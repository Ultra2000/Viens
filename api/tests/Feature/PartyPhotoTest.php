<?php

namespace Tests\Feature;

use App\Models\Guest;
use App\Models\Party;
use App\Models\PartyPhoto;
use App\Models\User;
use App\Notifications\ActivityNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PartyPhotoTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake(PartyPhoto::DISK);
    }

    public function test_anyone_with_the_link_adds_a_photo_with_their_name(): void
    {
        $party = $this->pastParty();

        $response = $this->post("/api/v1/invitations/{$party->link}/photos", [
            'photo' => UploadedFile::fake()->image('soiree.jpg', 1600, 1200),
            'name' => 'Sarah',
        ], ['Accept' => 'application/json']);

        $response->assertCreated()
            ->assertJsonPath('author.name', 'Sarah')
            ->assertJsonPath('width', 1600)
            ->assertJsonPath('mine', false);
        $photo = PartyPhoto::sole();
        Storage::disk(PartyPhoto::DISK)->assertExists([$photo->path, $photo->thumb_path]);
        [$thumbWidth] = getimagesizefromstring(Storage::disk(PartyPhoto::DISK)->get($photo->thumb_path));
        $this->assertSame(480, $thumbWidth);
    }

    public function test_a_known_guest_is_recognised_and_can_remove_only_their_photos(): void
    {
        $party = $this->pastParty();
        Guest::factory()->for($party)->withToken('secret-awa')->create(['name' => 'Awa', 'color' => 'lilac']);
        $someoneElses = PartyPhoto::factory()->for($party)->create();

        $id = $this->withHeader('X-Guest-Token', 'secret-awa')
            ->post("/api/v1/invitations/{$party->link}/photos", ['photo' => UploadedFile::fake()->image('a.jpg')], ['Accept' => 'application/json'])
            ->assertCreated()
            ->assertJsonPath('author.name', 'Awa')
            ->assertJsonPath('author.color', 'lilac')
            ->assertJsonPath('mine', true)
            ->json('id');

        $this->withHeader('X-Guest-Token', 'secret-awa')
            ->deleteJson("/api/v1/invitations/{$party->link}/photos/{$someoneElses->id}")
            ->assertForbidden();
        $this->withHeader('X-Guest-Token', 'secret-awa')
            ->deleteJson("/api/v1/invitations/{$party->link}/photos/{$id}")
            ->assertNoContent();

        $this->assertModelExists($someoneElses);
        $this->assertSame(1, $party->photos()->count());
    }

    public function test_a_name_is_needed_without_being_a_known_guest(): void
    {
        $party = $this->pastParty();

        $this->post("/api/v1/invitations/{$party->link}/photos", ['photo' => UploadedFile::fake()->image('a.jpg')], ['Accept' => 'application/json'])
            ->assertJsonValidationErrors('name');
    }

    public function test_only_pictures_are_accepted(): void
    {
        $party = $this->pastParty();

        $this->post("/api/v1/invitations/{$party->link}/photos", [
            'photo' => UploadedFile::fake()->create('notes.pdf', 100, 'application/pdf'),
            'name' => 'Sarah',
        ], ['Accept' => 'application/json'])->assertJsonValidationErrors('photo');
    }

    public function test_photos_wait_for_the_party_to_start(): void
    {
        $party = Party::factory()->create(['starts_at' => now()->addDays(3), 'kind' => 'anniv']);

        $this->post("/api/v1/invitations/{$party->link}/photos", [
            'photo' => UploadedFile::fake()->image('a.jpg'),
            'name' => 'Sarah',
        ], ['Accept' => 'application/json'])->assertJsonValidationErrors('photo');

        $this->getJson("/api/v1/invitations/{$party->link}/photos")->assertOk()->assertJsonPath('canAdd', false)
            ->assertJsonPath('kind', 'anniv');
    }

    public function test_the_host_is_told_once_per_person_when_photos_arrive(): void
    {
        $party = $this->pastParty();

        foreach (range(1, 3) as $i) {
            $this->post("/api/v1/invitations/{$party->link}/photos", [
                'photo' => UploadedFile::fake()->image("{$i}.jpg"),
                'name' => 'Sarah',
            ], ['Accept' => 'application/json'])->assertCreated();
        }

        $notifications = $party->host->notifications()->where('type', ActivityNotification::class)->get();
        $this->assertCount(1, $notifications);
        $this->assertSame('Sarah a ajouté 3 photos', $notifications->first()->data['title']);
        $this->assertSame("/soiree/{$party->id}/photos", $notifications->first()->data['href']);
    }

    public function test_the_gallery_lists_photos_and_who_shared_them(): void
    {
        $party = $this->pastParty();
        PartyPhoto::factory()->for($party)->count(2)->create(['author_name' => 'Inès']);
        PartyPhoto::factory()->for($party)->create(['author_name' => 'Yanis']);

        $this->getJson("/api/v1/invitations/{$party->link}/photos")
            ->assertOk()
            ->assertJsonCount(3, 'photos')
            ->assertJsonPath('authors', ['Inès', 'Yanis'])
            ->assertJsonPath('canAdd', true);

        Sanctum::actingAs($party->host);
        $this->getJson("/api/v1/parties/{$party->id}")
            ->assertJsonPath('photos', ['count' => 3, 'authors' => 2, 'album' => 0]);
    }

    public function test_the_host_picks_the_album_and_can_remove_any_photo(): void
    {
        $party = $this->pastParty();
        [$first, $second, $third] = PartyPhoto::factory()->for($party)->count(3)->create();
        $third->update(['in_album' => true]);
        Sanctum::actingAs($party->host);

        $this->putJson("/api/v1/parties/{$party->id}/photos/album", ['photoIds' => [$first->id, $second->id]])
            ->assertOk()
            ->assertJsonPath('inAlbum', 2);

        $this->assertTrue($first->fresh()->in_album);
        $this->assertFalse($third->fresh()->in_album);

        $this->getJson("/api/v1/parties/{$party->id}")->assertJsonPath('photos.album', 2);

        $this->deleteJson("/api/v1/invitations/{$party->link}/photos/{$third->id}")->assertNoContent();
        $this->assertModelMissing($third);
    }

    public function test_someone_else_cannot_pick_the_album(): void
    {
        $party = $this->pastParty();
        Sanctum::actingAs(User::factory()->device()->create());

        $this->putJson("/api/v1/parties/{$party->id}/photos/album", ['photoIds' => []])->assertForbidden();
    }

    public function test_the_file_and_its_thumbnail_are_served_by_their_signed_links(): void
    {
        $party = $this->pastParty();
        $photo = $this->post("/api/v1/invitations/{$party->link}/photos", [
            'photo' => UploadedFile::fake()->image('a.jpg', 800, 600),
            'name' => 'Sarah',
        ], ['Accept' => 'application/json'])->json();

        $this->get($photo['url'])->assertOk()->assertHeader('Cache-Control', 'max-age=43200, private');
        $this->get($photo['thumbUrl'])->assertOk();
    }

    public function test_a_photo_cannot_be_opened_with_its_id_alone(): void
    {
        $party = $this->pastParty();
        $photo = $this->post("/api/v1/invitations/{$party->link}/photos", [
            'photo' => UploadedFile::fake()->image('a.jpg'),
            'name' => 'Sarah',
        ], ['Accept' => 'application/json'])->json();

        $this->get("/api/v1/photos/{$photo['id']}")->assertForbidden();
        $this->get("/api/v1/photos/{$photo['id']}/thumb")->assertForbidden();
        // Une signature ne vaut que pour sa photo.
        $other = $this->post("/api/v1/invitations/{$party->link}/photos", [
            'photo' => UploadedFile::fake()->image('b.jpg'),
            'name' => 'Sarah',
        ], ['Accept' => 'application/json'])->json('id');
        $this->get(str_replace($photo['id'], $other, $photo['url']))->assertForbidden();
    }

    public function test_photo_links_expire_and_stay_the_same_within_a_window(): void
    {
        $this->travelTo(now()->setTime(13, 0));
        $party = $this->pastParty();
        $first = $this->post("/api/v1/invitations/{$party->link}/photos", [
            'photo' => UploadedFile::fake()->image('a.jpg'),
            'name' => 'Sarah',
        ], ['Accept' => 'application/json'])->json();

        // Même lien une heure plus tard : le téléphone le garde en cache.
        $this->travel(1)->hours();
        $this->assertSame($first['url'], $this->getJson("/api/v1/invitations/{$party->link}/photos")->json('photos.0.url'));

        // Au-delà de 24 h, le vieux lien ne marche plus ; la galerie en donne un nouveau.
        $this->travel(24)->hours();
        $this->get($first['url'])->assertForbidden();
        $fresh = $this->getJson("/api/v1/invitations/{$party->link}/photos")->json('photos.0.url');
        $this->assertNotSame($first['url'], $fresh);
        $this->get($fresh)->assertOk();
    }

    public function test_deleting_the_party_removes_its_files(): void
    {
        $party = $this->pastParty();
        $this->post("/api/v1/invitations/{$party->link}/photos", [
            'photo' => UploadedFile::fake()->image('a.jpg'),
            'name' => 'Sarah',
        ], ['Accept' => 'application/json'])->assertCreated();
        Sanctum::actingAs($party->host);

        $this->deleteJson("/api/v1/parties/{$party->id}")->assertNoContent();

        $this->assertSame([], Storage::disk(PartyPhoto::DISK)->allFiles());
    }

    public function test_the_album_alone_is_listed_in_party_order(): void
    {
        $party = $this->pastParty();
        $second = PartyPhoto::factory()->for($party)->inAlbum()->create(['created_at' => now()->subHour()]);
        $first = PartyPhoto::factory()->for($party)->inAlbum()->create(['created_at' => now()->subHours(2)]);
        PartyPhoto::factory()->for($party)->create();

        $this->getJson("/api/v1/invitations/{$party->link}/photos?album=1")
            ->assertOk()
            ->assertJsonPath('albumCount', 2)
            ->assertJsonPath('partyId', null)
            ->assertJsonPath('photos.0.id', $first->id)
            ->assertJsonPath('photos.1.id', $second->id);

        Sanctum::actingAs($party->host);
        $this->getJson("/api/v1/invitations/{$party->link}/photos?album=1")->assertJsonPath('partyId', $party->id);
    }

    public function test_souvenirs_list_my_parties_with_photos_newest_first(): void
    {
        $me = User::factory()->device()->create();
        $older = Party::factory()->for($me, 'host')->create(['starts_at' => now()->subMonth(), 'title' => 'Crémaillère']);
        $newer = Party::factory()->create(['starts_at' => now()->subWeek(), 'title' => 'Anniv de Mehdi']);
        Guest::factory()->for($newer)->for($me)->create();
        $withoutPhotos = Party::factory()->for($me, 'host')->create(['starts_at' => now()->subDay()]);
        $notMine = Party::factory()->create();
        PartyPhoto::factory()->for($older)->count(2)->create(['author_name' => 'Inès']);
        PartyPhoto::factory()->for($older)->inAlbum()->create(['author_name' => 'Yanis']);
        PartyPhoto::factory()->for($newer)->create();
        PartyPhoto::factory()->for($notMine)->create();
        Sanctum::actingAs($me);

        $response = $this->getJson('/api/v1/me/souvenirs')
            ->assertOk()
            ->assertJsonCount(2, 'parties')
            ->assertJsonPath('parties.0.title', 'Anniv de Mehdi')
            ->assertJsonPath('parties.0.isHost', false)
            ->assertJsonPath('parties.1.photos', 3)
            ->assertJsonPath('parties.1.authors', 2)
            ->assertJsonPath('parties.1.album', 1)
            ->assertJsonCount(3, 'parties.1.covers');

        $this->assertNotContains($withoutPhotos->id, collect($response->json('parties'))->pluck('id'));
    }

    private function pastParty(): Party
    {
        return Party::factory()->create(['starts_at' => now()->subDay()]);
    }

    public function test_a_picture_too_large_to_open_is_refused(): void
    {
        $party = $this->pastParty();
        // Une image d'une seule couleur : quelques Ko sur le disque, des centaines de Mo une fois ouverte.
        $path = tempnam(sys_get_temp_dir(), 'photo');
        $image = imagecreate(5000, 5000);
        imagecolorallocate($image, 255, 255, 255);
        imagepng($image, $path);

        $this->post("/api/v1/invitations/{$party->link}/photos", ['photo' => new UploadedFile($path, 'piege.png', 'image/png', null, true), 'name' => 'Sarah'], ['Accept' => 'application/json'])
            ->assertJsonValidationErrors(['photo' => 'Cette photo est trop grande (4000 pixels au plus).']);

        unlink($path);
        $this->assertSame([], Storage::disk(PartyPhoto::DISK)->allFiles());
    }

    public function test_strangers_guests_and_the_whole_gallery_have_a_limit(): void
    {
        $party = $this->pastParty();
        $awa = Guest::factory()->for($party)->withToken('awa')->create();
        $send = fn (array $headers = []) => $this->post("/api/v1/invitations/{$party->link}/photos", ['photo' => UploadedFile::fake()->image('a.jpg', 10, 10), 'name' => 'Sarah'], ['Accept' => 'application/json', ...$headers]);

        $this->fill($party, PartyPhoto::MAX_UNKNOWN);
        $send()->assertJsonValidationErrors('photo');
        $send(['X-Guest-Token' => 'awa'])->assertCreated();

        $this->fill($party, PartyPhoto::MAX_PER_GUEST - 1, $awa);
        $send(['X-Guest-Token' => 'awa'])->assertJsonValidationErrors('photo');

        Sanctum::actingAs($party->host);
        $send()->assertCreated();
        $this->fill($party, PartyPhoto::MAX_PER_PARTY - $party->photos()->count());
        $send()->assertJsonValidationErrors('photo');
    }

    /** Remplit la galerie sans passer par l'envoi. */
    private function fill(Party $party, int $count, ?Guest $guest = null): void
    {
        $rows = PartyPhoto::factory()->for($party)->count($count)->make(['guest_id' => $guest?->id, 'by_host' => false])
            ->map(fn (PartyPhoto $photo): array => [...$photo->getAttributes(), 'id' => strtolower((string) Str::ulid()), 'created_at' => now(), 'updated_at' => now()]);
        foreach ($rows->chunk(200) as $chunk) {
            PartyPhoto::insert($chunk->all());
        }
    }
}
