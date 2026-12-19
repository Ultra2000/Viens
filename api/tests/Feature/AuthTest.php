<?php

namespace Tests\Feature;

use App\Mail\MagicLinkMail;
use App\Models\GiftExchange;
use App\Models\Guest;
use App\Models\MagicLink;
use App\Models\Party;
use App\Models\Pot;
use App\Models\User;
use App\Models\Wishlist;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_device_signup_creates_an_account_without_email_and_returns_a_token(): void
    {
        $response = $this->postJson('/api/v1/auth/device', ['name' => 'Fréjus']);

        $response->assertCreated()
            ->assertJsonPath('user.name', 'Fréjus')
            ->assertJsonPath('user.initials', 'FR')
            ->assertJsonPath('user.hasEmail', false);

        $this->withToken($response->json('token'))
            ->getJson('/api/v1/me')
            ->assertOk()
            ->assertJsonPath('name', 'Fréjus');
    }

    public function test_device_signup_requires_a_name(): void
    {
        $this->postJson('/api/v1/auth/device', ['name' => ''])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('name');
    }

    public function test_magic_link_is_emailed_with_a_link_to_the_app(): void
    {
        Mail::fake();

        $this->postJson('/api/v1/auth/magic-link', ['email' => 'Frejus@Example.com'])
            ->assertAccepted();

        Mail::assertSent(MagicLinkMail::class, function (MagicLinkMail $mail): bool {
            return $mail->hasTo('frejus@example.com')
                && str_starts_with($mail->url, config('app.frontend_url').'/connexion?token=');
        });
    }

    public function test_magic_link_adds_the_email_to_the_device_account_that_asked_for_it(): void
    {
        Mail::fake();
        $device = User::factory()->device()->create(['name' => 'Fréjus']);
        Sanctum::actingAs($device);

        $this->postJson('/api/v1/auth/magic-link', ['email' => 'frejus@example.com'])->assertAccepted();
        $token = $this->sentToken();

        $this->postJson('/api/v1/auth/magic-link/verify', ['token' => $token])
            ->assertOk()
            ->assertJsonPath('user.id', $device->id)
            ->assertJsonPath('user.email', 'frejus@example.com');

        $this->assertNotNull($device->fresh()->email_verified_at);
    }

    public function test_magic_link_moves_device_parties_and_answers_into_the_existing_email_account(): void
    {
        Mail::fake();
        $existing = User::factory()->create(['email' => 'frejus@example.com']);
        $device = User::factory()->device()->create();
        $party = Party::factory()->for($device, 'host')->create();
        $answer = Guest::factory()->for($device)->create();
        Sanctum::actingAs($device);

        $this->postJson('/api/v1/auth/magic-link', ['email' => 'frejus@example.com'])->assertAccepted();

        $this->postJson('/api/v1/auth/magic-link/verify', ['token' => $this->sentToken()])
            ->assertOk()
            ->assertJsonPath('user.id', $existing->id);

        $this->assertSame($existing->id, $party->fresh()->user_id);
        $this->assertSame($existing->id, $answer->fresh()->user_id);
        $this->assertModelMissing($device);
    }

    public function test_magic_link_keeps_draws_lists_pots_and_activity_of_the_device_account(): void
    {
        Mail::fake();
        $existing = User::factory()->create(['email' => 'frejus@example.com']);
        $device = User::factory()->device()->create();
        $exchange = GiftExchange::factory()->for($device, 'host')->create();
        $wishlist = Wishlist::factory()->for($device, 'owner')->create();
        $pot = Pot::factory()->for($device, 'owner')->create();
        $party = Party::factory()->for($device, 'host')->create();
        $this->postJson("/api/v1/invitations/{$party->link}/response", ['name' => 'Sarah', 'rsvp' => 'yes'])->assertCreated();
        Sanctum::actingAs($device);

        $this->postJson('/api/v1/auth/magic-link', ['email' => 'frejus@example.com'])->assertAccepted();
        $this->postJson('/api/v1/auth/magic-link/verify', ['token' => $this->sentToken()])->assertOk();

        $this->assertSame($existing->id, $exchange->fresh()->user_id);
        $this->assertSame($existing->id, $wishlist->fresh()->user_id);
        $this->assertSame($existing->id, $pot->fresh()->user_id);
        $this->assertSame(1, $existing->notifications()->count());
    }

    public function test_magic_link_without_account_creates_one(): void
    {
        Mail::fake();

        $this->postJson('/api/v1/auth/magic-link', ['email' => 'awa@example.com'])->assertAccepted();

        $this->postJson('/api/v1/auth/magic-link/verify', ['token' => $this->sentToken()])
            ->assertOk()
            ->assertJsonPath('user.email', 'awa@example.com')
            ->assertJsonPath('user.name', 'Awa');
    }

    public function test_magic_link_works_only_once(): void
    {
        Mail::fake();
        $this->postJson('/api/v1/auth/magic-link', ['email' => 'awa@example.com']);
        $token = $this->sentToken();

        $this->postJson('/api/v1/auth/magic-link/verify', ['token' => $token])->assertOk();

        $this->postJson('/api/v1/auth/magic-link/verify', ['token' => $token])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('token');
    }

    public function test_expired_magic_link_is_rejected(): void
    {
        Mail::fake();
        $this->postJson('/api/v1/auth/magic-link', ['email' => 'awa@example.com']);
        $token = $this->sentToken();

        $this->travel(MagicLink::LIFETIME_MINUTES + 1)->minutes();

        $this->postJson('/api/v1/auth/magic-link/verify', ['token' => $token])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('token');
    }

    public function test_logout_revokes_the_token(): void
    {
        $token = User::factory()->device()->create()->createToken('app')->plainTextToken;

        $this->withToken($token)->postJson('/api/v1/auth/logout')->assertNoContent();

        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/api/v1/me')->assertUnauthorized();
    }

    public function test_profile_name_can_be_changed(): void
    {
        Sanctum::actingAs(User::factory()->device()->create(['name' => 'Fred']));

        $this->patchJson('/api/v1/me', ['name' => 'Fréjus'])
            ->assertOk()
            ->assertJsonPath('name', 'Fréjus');
    }

    private function sentToken(): string
    {
        $url = null;
        Mail::assertSent(MagicLinkMail::class, function (MagicLinkMail $mail) use (&$url): bool {
            $url = $mail->url;

            return true;
        });

        parse_str((string) parse_url($url, PHP_URL_QUERY), $query);

        return $query['token'];
    }
}
