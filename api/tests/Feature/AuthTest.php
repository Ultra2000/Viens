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

    public function test_without_a_session_the_email_has_a_link_and_a_code(): void
    {
        Mail::fake();

        $this->postJson('/api/v1/auth/magic-link', ['email' => 'Frejus@Example.com'])
            ->assertAccepted();

        Mail::assertSent(MagicLinkMail::class, function (MagicLinkMail $mail): bool {
            $mail->assertSeeInHtml(implode(' ', str_split($mail->code, 4)));

            return $mail->hasTo('frejus@example.com')
                && str_starts_with($mail->url, config('app.frontend_url').'/connexion?token=');
        });
    }

    public function test_the_code_adds_the_email_to_the_device_account_that_asked_for_it(): void
    {
        $device = User::factory()->device()->create(['name' => 'Fréjus']);
        Sanctum::actingAs($device);
        $mail = $this->askFor('frejus@example.com');

        // Le lien ouvrirait un compte à part : on ne l'envoie pas.
        $this->assertNull($mail->url);
        $this->postJson('/api/v1/auth/magic-link/code', ['email' => 'Frejus@example.com', 'code' => $mail->code])
            ->assertOk()
            ->assertJsonPath('user.id', $device->id)
            ->assertJsonPath('user.email', 'frejus@example.com');

        $this->assertNotNull($device->fresh()->email_verified_at);
    }

    public function test_the_code_moves_device_parties_and_answers_into_the_existing_email_account(): void
    {
        $existing = User::factory()->create(['email' => 'frejus@example.com']);
        $device = User::factory()->device()->create();
        $party = Party::factory()->for($device, 'host')->create();
        $answer = Guest::factory()->for($device)->create();
        Sanctum::actingAs($device);

        $this->postJson('/api/v1/auth/magic-link/code', ['email' => 'frejus@example.com', 'code' => $this->askFor('frejus@example.com')->code])
            ->assertOk()
            ->assertJsonPath('user.id', $existing->id);

        $this->assertSame($existing->id, $party->fresh()->user_id);
        $this->assertSame($existing->id, $answer->fresh()->user_id);
        $this->assertModelMissing($device);
    }

    public function test_the_code_keeps_draws_lists_pots_and_activity_of_the_device_account(): void
    {
        $existing = User::factory()->create(['email' => 'frejus@example.com']);
        $device = User::factory()->device()->create();
        $exchange = GiftExchange::factory()->for($device, 'host')->create();
        $wishlist = Wishlist::factory()->for($device, 'owner')->create();
        $pot = Pot::factory()->for($device, 'owner')->create();
        $party = Party::factory()->for($device, 'host')->create();
        $this->postJson("/api/v1/invitations/{$party->link}/response", ['name' => 'Sarah', 'rsvp' => 'yes'])->assertCreated();
        Sanctum::actingAs($device);

        $this->postJson('/api/v1/auth/magic-link/code', ['email' => 'frejus@example.com', 'code' => $this->askFor('frejus@example.com')->code])->assertOk();

        $this->assertSame($existing->id, $exchange->fresh()->user_id);
        $this->assertSame($existing->id, $wishlist->fresh()->user_id);
        $this->assertSame($existing->id, $pot->fresh()->user_id);
        $this->assertSame(1, $existing->notifications()->count());
    }

    public function test_nobody_keeps_access_to_the_account_of_the_address_they_typed(): void
    {
        $intruder = User::factory()->device()->create(['name' => 'Pirate']);
        ['token' => $token, 'code' => $code] = MagicLink::issue('victime@example.com', $intruder);

        // La personne visée ouvre le lien sur son appareil : elle a son propre compte.
        $victim = $this->postJson('/api/v1/auth/magic-link/verify', ['token' => $token])->assertOk()->json('user.id');

        $this->assertNotSame($intruder->id, $victim);
        $this->assertNull($intruder->fresh()->email);
        // Et le code ne sert à rien ailleurs que sur l'appareil qui l'a demandé.
        $this->postJson('/api/v1/auth/magic-link/code', ['email' => 'victime@example.com', 'code' => $code])->assertJsonValidationErrors('code');
    }

    public function test_the_code_connects_a_phone_without_a_session_even_after_the_link_was_opened(): void
    {
        $existing = User::factory()->create(['email' => 'awa@example.com']);
        $mail = $this->askFor('awa@example.com');
        parse_str((string) parse_url($mail->url, PHP_URL_QUERY), $query);
        $this->postJson('/api/v1/auth/magic-link/verify', ['token' => $query['token']])->assertOk();

        $this->postJson('/api/v1/auth/magic-link/code', ['email' => 'awa@example.com', 'code' => $mail->code])
            ->assertOk()
            ->assertJsonPath('user.id', $existing->id);
        // Une seule fois.
        $this->postJson('/api/v1/auth/magic-link/code', ['email' => 'awa@example.com', 'code' => $mail->code])->assertJsonValidationErrors('code');
    }

    public function test_the_code_stops_working_after_five_wrong_tries_or_half_an_hour(): void
    {
        $code = $this->askFor('awa@example.com')->code;
        $wrong = $code === '00000000' ? '00000001' : '00000000';
        for ($i = 0; $i < MagicLink::MAX_ATTEMPTS; $i++) {
            $this->postJson('/api/v1/auth/magic-link/code', ['email' => 'awa@example.com', 'code' => $wrong])->assertJsonValidationErrors('code');
        }
        $this->postJson('/api/v1/auth/magic-link/code', ['email' => 'awa@example.com', 'code' => $code])->assertJsonValidationErrors('code');

        $late = $this->askFor('awa@example.com')->code;
        $this->travel(MagicLink::LIFETIME_MINUTES + 1)->minutes();
        $this->postJson('/api/v1/auth/magic-link/code', ['email' => 'awa@example.com', 'code' => $late])->assertJsonValidationErrors('code');
    }

    public function test_one_address_receives_at_most_five_login_emails_an_hour(): void
    {
        Mail::fake();

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/v1/auth/magic-link', ['email' => 'awa@example.com'])->assertAccepted();
        }

        $this->postJson('/api/v1/auth/magic-link', ['email' => 'AWA@example.com'])
            ->assertTooManyRequests()
            ->assertJsonPath('message', fn (string $message): bool => str_contains($message, 'dans une heure'));
        $this->postJson('/api/v1/auth/magic-link', ['email' => 'tom@example.com'])->assertAccepted();
        Mail::assertSentCount(6);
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

    /** Demande un e-mail de connexion et le renvoie. */
    private function askFor(string $email): MagicLinkMail
    {
        Mail::fake();
        $this->postJson('/api/v1/auth/magic-link', ['email' => $email])->assertAccepted();

        return Mail::sent(MagicLinkMail::class)->sole();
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
