<?php

namespace Tests\Feature;

use App\Enums\Rsvp;
use App\Jobs\SendPushNotification;
use App\Models\Guest;
use App\Models\Party;
use App\Models\PushToken;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PushNotificationTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_phone_registers_its_push_token_once(): void
    {
        $user = User::factory()->device()->create();
        Sanctum::actingAs($user);

        $this->postJson('/api/v1/me/push-tokens', ['token' => 'ExponentPushToken[abc123]', 'platform' => 'ios'])->assertNoContent();
        $this->postJson('/api/v1/me/push-tokens', ['token' => 'ExponentPushToken[abc123]', 'platform' => 'ios'])->assertNoContent();

        $this->assertSame(1, $user->pushTokens()->count());
    }

    public function test_a_token_moves_to_the_account_now_signed_in_on_the_phone(): void
    {
        $token = PushToken::factory()->create(['token' => 'ExponentPushToken[shared]']);
        $newOwner = User::factory()->device()->create();
        Sanctum::actingAs($newOwner);

        $this->postJson('/api/v1/me/push-tokens', ['token' => 'ExponentPushToken[shared]'])->assertNoContent();

        $this->assertTrue($token->fresh()->user->is($newOwner));
    }

    public function test_something_that_is_not_an_expo_token_is_refused(): void
    {
        Sanctum::actingAs(User::factory()->device()->create());

        $this->postJson('/api/v1/me/push-tokens', ['token' => 'n’importe quoi'])->assertJsonValidationErrors('token');
    }

    public function test_signing_out_of_notifications_removes_only_my_token(): void
    {
        $mine = PushToken::factory()->create();
        $someoneElses = PushToken::factory()->create();
        Sanctum::actingAs($mine->user);

        $this->deleteJson('/api/v1/me/push-tokens', ['token' => $mine->token])->assertNoContent();
        $this->deleteJson('/api/v1/me/push-tokens', ['token' => $someoneElses->token])->assertNoContent();

        $this->assertModelMissing($mine);
        $this->assertModelExists($someoneElses);
    }

    public function test_the_host_gets_a_push_when_a_guest_answers(): void
    {
        Bus::fake();
        $host = User::factory()->device()->create();
        PushToken::factory()->for($host)->create();
        $party = Party::factory()->for($host, 'host')->create(['title' => 'Mon anniv']);

        $this->postJson("/api/v1/invitations/{$party->code}/response", ['name' => 'Sarah', 'rsvp' => 'yes'])->assertCreated();

        Bus::assertDispatched(SendPushNotification::class, fn (SendPushNotification $job): bool => $job->userIds === [$host->id]
            && $job->title === 'Sarah vient'
            && $job->body === 'Mon anniv'
            && $job->data === ['href' => "/soiree/{$party->id}"]
            && $job->badges === [$host->id => 1]);
    }

    public function test_changing_your_mind_quickly_does_not_buzz_the_host_twice(): void
    {
        Bus::fake();
        $host = User::factory()->device()->create();
        PushToken::factory()->for($host)->create();
        $party = Party::factory()->for($host, 'host')->create();

        $token = $this->postJson("/api/v1/invitations/{$party->code}/response", ['name' => 'Sarah', 'rsvp' => 'yes'])->json('guestToken');
        $this->withHeader('X-Guest-Token', $token)
            ->postJson("/api/v1/invitations/{$party->code}/response", ['name' => 'Sarah', 'rsvp' => 'maybe'])
            ->assertOk();

        Bus::assertDispatchedTimes(SendPushNotification::class, 1);
    }

    public function test_nothing_is_sent_to_a_host_without_a_registered_phone(): void
    {
        Bus::fake();
        $party = Party::factory()->create();

        $this->postJson("/api/v1/invitations/{$party->code}/response", ['name' => 'Sarah', 'rsvp' => 'yes'])->assertCreated();

        Bus::assertNotDispatched(SendPushNotification::class);
    }

    public function test_a_message_to_everyone_reaches_guests_using_the_app(): void
    {
        Bus::fake();
        $host = User::factory()->device()->create(['name' => 'Fréjus']);
        $party = Party::factory()->for($host, 'host')->create(['title' => 'Crémaillère']);
        $coming = User::factory()->device()->create();
        $voter = User::factory()->device()->create();
        $notComing = User::factory()->device()->create();
        Guest::factory()->for($party)->for($coming)->create(['rsvp' => Rsvp::Yes]);
        Guest::factory()->for($party)->for($voter)->create(['rsvp' => null]);
        Guest::factory()->for($party)->for($notComing)->create(['rsvp' => Rsvp::No]);
        Guest::factory()->for($party)->create(['rsvp' => Rsvp::Yes]);
        PushToken::factory()->for($coming)->create();
        Sanctum::actingAs($host);

        $this->postJson("/api/v1/parties/{$party->id}/messages", ['body' => 'Ramenez vos maillots !'])->assertCreated();

        Bus::assertDispatched(SendPushNotification::class, fn (SendPushNotification $job): bool => $job->userIds === [$coming->id, $voter->id]
            && $job->title === 'Fréjus · Crémaillère'
            && $job->body === 'Ramenez vos maillots !'
            && $job->data === ['href' => "/c/{$party->code}"]);
    }

    public function test_the_job_sends_through_expo_and_forgets_uninstalled_phones(): void
    {
        $user = User::factory()->device()->create();
        $alive = PushToken::factory()->for($user)->create(['token' => 'ExponentPushToken[alive]']);
        $gone = PushToken::factory()->for($user)->create(['token' => 'ExponentPushToken[gone]']);
        Http::fake(['exp.host/*' => Http::response(['data' => [
            ['status' => 'ok', 'id' => 'ticket-1'],
            ['status' => 'error', 'message' => 'not registered', 'details' => ['error' => 'DeviceNotRegistered']],
        ]])]);

        (new SendPushNotification([$user->id], 'Sarah vient', 'Mon anniv', ['href' => '/soiree/1'], [$user->id => 3]))->handle();

        Http::assertSent(fn (Request $request): bool => $request->url() === 'https://exp.host/--/api/v2/push/send'
            && ! $request->hasHeader('Authorization')
            && $request[0] === [
                'to' => 'ExponentPushToken[alive]',
                'title' => 'Sarah vient',
                'body' => 'Mon anniv',
                'data' => ['href' => '/soiree/1'],
                'sound' => 'default',
                'channelId' => 'default',
                'badge' => 3,
            ]);
        $this->assertModelExists($alive);
        $this->assertModelMissing($gone);
    }

    public function test_the_access_token_is_sent_when_configured(): void
    {
        config(['services.expo.access_token' => 'secret-expo']);
        $token = PushToken::factory()->create();
        Http::fake(['exp.host/*' => Http::response(['data' => [['status' => 'ok', 'id' => 'ticket-1']]])]);

        (new SendPushNotification([$token->user_id], 'Titre', 'Texte'))->handle();

        Http::assertSent(fn (Request $request): bool => $request->hasHeader('Authorization', 'Bearer secret-expo'));
    }
}
