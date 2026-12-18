<?php

namespace Tests\Feature;

use App\Mail\PartyNewsMail;
use App\Models\Guest;
use App\Models\Party;
use App\Models\PartyPhoto;
use App\Notifications\ActivityNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PhotoRetentionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake(PartyPhoto::DISK);
        Mail::fake();
    }

    public function test_photos_outside_the_album_are_erased_a_year_after_the_party(): void
    {
        $party = Party::factory()->create(['starts_at' => now()->subMinutes(30)]);
        $kept = $this->upload($party);
        $erased = $this->upload($party);
        $kept->update(['in_album' => true]);

        // Un an plus tard, pour la première soirée seulement.
        $this->travel(1)->years();
        $this->travel(-1)->hours();
        $this->artisan('model:prune', ['--model' => [PartyPhoto::class]])->assertSuccessful();
        $this->assertModelExists($erased);

        $this->travel(2)->hours();
        // Une soirée d'il y a six mois garde ses photos.
        $recent = $this->upload(Party::factory()->create(['starts_at' => now()->subMonths(6)]));
        $this->artisan('model:prune', ['--model' => [PartyPhoto::class]])->assertSuccessful();

        $this->assertModelMissing($erased);
        Storage::disk(PartyPhoto::DISK)->assertMissing($erased->path);
        $this->assertModelExists($kept);
        Storage::disk(PartyPhoto::DISK)->assertExists($kept->path);
        $this->assertModelExists($recent);
    }

    public function test_host_and_guests_are_warned_a_month_before_once(): void
    {
        $party = Party::factory()->create(['starts_at' => now()->subMonthsNoOverflow(11)->subDay(), 'title' => 'Crémaillère']);
        Guest::factory()->for($party)->create(['email' => 'sarah@example.com', 'rsvp' => 'yes']);
        Guest::factory()->for($party)->create(['email' => 'non@example.com', 'rsvp' => 'no']);
        $this->upload($party);

        $this->artisan('photos:warn-expiry')->expectsOutput('1 soirée(s) prévenue(s).')->assertSuccessful();
        $this->app->terminate();

        $this->assertNotNull($party->fresh()->photos_warned_at);
        $notification = $party->host->notifications()->where('type', ActivityNotification::class)->where('data->key', "photos-expiring:{$party->id}")->sole();
        $this->assertStringStartsWith('Les photos hors album seront effacées le', $notification->data['title']);
        $this->assertSame("/soiree/{$party->id}/photos", $notification->data['href']);
        Mail::assertSent(PartyNewsMail::class, 1);
        Mail::assertSent(PartyNewsMail::class, fn (PartyNewsMail $mail) => $mail->hasTo('sarah@example.com'));

        // Pas deux fois.
        $this->artisan('photos:warn-expiry')->expectsOutput('0 soirée(s) prévenue(s).');
    }

    public function test_no_warning_without_photos_to_erase_or_too_early(): void
    {
        $onlyAlbum = Party::factory()->create(['starts_at' => now()->subMonthsNoOverflow(11)->subDay()]);
        $this->upload($onlyAlbum)->update(['in_album' => true]);
        $tooEarly = Party::factory()->create(['starts_at' => now()->subMonths(10)]);
        $this->upload($tooEarly);

        $this->artisan('photos:warn-expiry')->expectsOutput('0 soirée(s) prévenue(s).');
    }

    public function test_the_gallery_says_when_photos_will_be_erased(): void
    {
        $party = Party::factory()->create(['starts_at' => now()->subDay()]);

        $this->getJson("/api/v1/invitations/{$party->link}/photos")
            ->assertOk()
            ->assertJsonPath('expiresAt', $party->starts_at->copy()->addYear()->toIso8601String());
    }

    private function upload(Party $party): PartyPhoto
    {
        $id = $this->post("/api/v1/invitations/{$party->link}/photos", [
            'photo' => UploadedFile::fake()->image('a.jpg'),
            'name' => 'Sarah',
        ], ['Accept' => 'application/json'])->assertCreated()->json('id');

        return PartyPhoto::findOrFail($id);
    }
}
