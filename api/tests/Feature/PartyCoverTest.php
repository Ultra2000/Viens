<?php

namespace Tests\Feature;

use App\Models\Party;
use App\Models\PartyPhoto;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PartyCoverTest extends TestCase
{
    use RefreshDatabase;

    private User $host;

    private Party $party;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake(PartyPhoto::DISK);
        $this->host = User::factory()->create();
        $this->party = Party::factory()->for($this->host, 'host')->create();
    }

    private function upload(int $width = 2000, int $height = 1000): string
    {
        Sanctum::actingAs($this->host);

        return $this->post("/api/v1/parties/{$this->party->id}/cover", ['photo' => UploadedFile::fake()->image('a.jpg', $width, $height)], ['Accept' => 'application/json'])
            ->assertOk()
            ->json('cover.url');
    }

    public function test_without_a_photo_the_poster_keeps_its_color(): void
    {
        $this->getJson("/api/v1/invitations/{$this->party->link}")
            ->assertJsonPath('cover', null)
            ->assertJsonPath('color', $this->party->color->value);
    }

    public function test_the_photo_is_resized_and_shown_to_those_who_have_the_link(): void
    {
        $this->upload();
        [$width, $height] = getimagesizefromstring(Storage::disk(PartyPhoto::DISK)->get($this->party->refresh()->cover_path));
        $this->assertSame([1600, 800], [$width, $height]);

        $url = $this->getJson("/api/v1/invitations/{$this->party->link}")->json('cover.url');
        $this->get($url)->assertOk()->assertHeader('Content-Type', 'image/jpeg');
        $this->get(strtok($url, '?'))->assertForbidden();
    }

    public function test_a_new_photo_replaces_the_file_and_the_address(): void
    {
        $first = $this->upload();
        $old = $this->party->refresh()->cover_path;
        $second = $this->upload();

        $this->assertNotSame($first, $second);
        Storage::disk(PartyPhoto::DISK)->assertMissing($old);
        Storage::disk(PartyPhoto::DISK)->assertExists($this->party->refresh()->cover_path);
    }

    public function test_the_photo_can_be_removed_and_goes_with_the_party(): void
    {
        $this->upload();
        $path = $this->party->refresh()->cover_path;
        $this->deleteJson("/api/v1/parties/{$this->party->id}/cover")->assertOk()->assertJsonPath('cover', null);
        Storage::disk(PartyPhoto::DISK)->assertMissing($path);

        $this->upload();
        $path = $this->party->refresh()->cover_path;
        $this->deleteJson("/api/v1/parties/{$this->party->id}")->assertNoContent();
        Storage::disk(PartyPhoto::DISK)->assertMissing($path);
    }

    public function test_the_host_moves_the_photo_and_the_link_preview_follows(): void
    {
        Sanctum::actingAs($this->host);
        // Rouge en haut, bleu en bas : on voit quelle partie est montrée.
        $image = imagecreatetruecolor(1000, 2000);
        imagefilledrectangle($image, 0, 0, 1000, 999, 0xFF0000);
        imagefilledrectangle($image, 0, 1000, 1000, 2000, 0x0000FF);
        imagejpeg($image, $path = tempnam(sys_get_temp_dir(), 'affiche'));
        $photo = new UploadedFile($path, 'a.jpg', 'image/jpeg', null, true);

        $this->post("/api/v1/parties/{$this->party->id}/cover", ['photo' => $photo, 'x' => 50, 'y' => 0], ['Accept' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('cover.width', 800)
            ->assertJsonPath('cover.height', 1600)
            ->assertJsonPath('cover.y', 0);
        $this->assertSame('rouge', $this->previewColor());

        $this->patchJson("/api/v1/parties/{$this->party->id}", ['coverY' => 100])->assertOk()->assertJsonPath('cover.y', 100)->assertJsonPath('cover.x', 50);
        $this->assertSame('bleu', $this->previewColor());

        $this->patchJson("/api/v1/parties/{$this->party->id}", ['coverY' => 101])->assertJsonValidationErrors('coverY');
        unlink($path);
    }

    private function previewColor(): string
    {
        $color = imagecolorat(imagecreatefromstring($this->get("/c/{$this->party->link}/apercu.jpg")->getContent()), 1190, 300);

        return ($color >> 16 & 0xFF) > ($color & 0xFF) ? 'rouge' : 'bleu';
    }

    public function test_only_the_host_changes_the_photo(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->post("/api/v1/parties/{$this->party->id}/cover", ['photo' => UploadedFile::fake()->image('a.jpg')], ['Accept' => 'application/json'])->assertForbidden();
        $this->deleteJson("/api/v1/parties/{$this->party->id}/cover")->assertForbidden();
    }

    public function test_files_that_are_not_reasonable_photos_are_refused(): void
    {
        Sanctum::actingAs($this->host);

        foreach ([UploadedFile::fake()->create('a.pdf', 10, 'application/pdf'), UploadedFile::fake()->image('a.png', 4001, 10)] as $file) {
            $this->post("/api/v1/parties/{$this->party->id}/cover", ['photo' => $file], ['Accept' => 'application/json'])->assertJsonValidationErrors('photo');
        }
        $this->assertNull($this->party->refresh()->cover_path);
    }

    public function test_a_new_party_can_take_the_photo_of_the_old_one(): void
    {
        $this->upload();
        $body = ['title' => 'Le retour', 'color' => 'pink', 'kind' => 'autre', 'poll' => false, 'dates' => [now()->addWeek()->toIso8601String()], 'bringEnabled' => false, 'kittyEnabled' => false, 'fromPartyId' => $this->party->id];

        $this->postJson('/api/v1/parties', $body)->assertCreated()->assertJsonPath('cover', null);
        $id = $this->postJson('/api/v1/parties', [...$body, 'copyCover' => true, 'coverY' => 20])->assertCreated()->assertJsonPath('cover.width', 1600)->assertJsonPath('cover.y', 20)->json('id');

        $copy = Party::query()->find($id)->cover_path;
        $this->assertNotSame($this->party->refresh()->cover_path, $copy);
        Storage::disk(PartyPhoto::DISK)->assertExists($copy);
    }

    public function test_the_link_preview_uses_the_photo(): void
    {
        $this->upload();
        $this->get("/c/{$this->party->link}")->assertSee('/apercu.jpg?v=', false);
        $image = $this->get("/c/{$this->party->link}/apercu.jpg")->assertOk()->assertHeader('Content-Type', 'image/jpeg')->getContent();
        $this->assertSame([1200, 630], array_slice(getimagesizefromstring($image), 0, 2));

        // Fichier perdu : l'affiche en couleur prend le relais.
        Storage::disk(PartyPhoto::DISK)->delete($this->party->refresh()->cover_path);
        $this->get("/c/{$this->party->link}/apercu.jpg")->assertOk()->assertHeader('Content-Type', 'image/png');
    }
}
