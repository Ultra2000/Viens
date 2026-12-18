<?php

namespace Tests\Feature;

use App\Models\GiftExchange;
use App\Models\Guest;
use App\Models\Party;
use App\Models\PartyPhoto;
use App\Models\Pot;
use App\Models\PushToken;
use App\Models\User;
use App\Models\Wishlist;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AccountDeletionTest extends TestCase
{
    use RefreshDatabase;

    public function test_deleting_the_account_removes_everything_it_owns(): void
    {
        Storage::fake(PartyPhoto::DISK);
        $user = User::factory()->create();
        $party = Party::factory()->for($user, 'host')->create(['starts_at' => now()->subDay()]);
        $this->post("/api/v1/invitations/{$party->link}/photos", [
            'photo' => UploadedFile::fake()->image('a.jpg'),
            'name' => 'Sarah',
        ], ['Accept' => 'application/json'])->assertCreated();
        $exchange = GiftExchange::factory()->create(['user_id' => $user->id]);
        $wishlist = Wishlist::factory()->create(['user_id' => $user->id]);
        $pot = Pot::factory()->create(['user_id' => $user->id]);
        PushToken::factory()->create(['user_id' => $user->id]);
        $token = $user->createToken('app')->plainTextToken;

        $this->withToken($token)->deleteJson('/api/v1/me')->assertNoContent();

        $this->assertModelMissing($user);
        $this->assertModelMissing($party);
        $this->assertModelMissing($exchange);
        $this->assertModelMissing($wishlist);
        $this->assertModelMissing($pot);
        $this->assertDatabaseCount('push_tokens', 0);
        $this->assertDatabaseCount('personal_access_tokens', 0);
        $this->assertDatabaseCount('party_photos', 0);
        $this->assertSame([], Storage::disk(PartyPhoto::DISK)->allFiles(PartyPhoto::directory($party)));

        // L'ancien jeton ne marche plus.
        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/api/v1/me')->assertUnauthorized();
    }

    public function test_answers_to_other_parties_stay_but_are_detached_and_without_email(): void
    {
        $user = User::factory()->create();
        $other = Party::factory()->create();
        $guest = Guest::factory()->for($other)->create(['user_id' => $user->id, 'name' => 'Inès', 'email' => 'ines@example.com']);
        $token = $user->createToken('app')->plainTextToken;

        $this->withToken($token)->deleteJson('/api/v1/me')->assertNoContent();

        $this->assertModelExists($other);
        $guest->refresh();
        $this->assertNull($guest->user_id);
        $this->assertNull($guest->email);
        $this->assertSame('Inès', $guest->name);
    }

    public function test_deleting_needs_to_be_signed_in(): void
    {
        $this->deleteJson('/api/v1/me')->assertUnauthorized();
    }
}
