<?php

namespace Tests\Feature;

use App\Enums\Rsvp;
use App\Jobs\SendPushNotification;
use App\Models\Guest;
use App\Models\Party;
use App\Models\PushToken;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** L'invité qui ouvre l'app reçoit un compte avec le prénom de sa réponse. */
class GuestAccountTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_guest_gets_an_account_and_finds_the_party_in_my_parties(): void
    {
        $party = Party::factory()->create();
        $guestToken = $this->postJson("/api/v1/invitations/{$party->link}/response", ['name' => 'Sarah', 'rsvp' => 'yes'])->json('guestToken');

        $token = $this->withHeader('X-Guest-Token', $guestToken)
            ->postJson("/api/v1/invitations/{$party->link}/account")
            ->assertCreated()
            ->assertJsonPath('user.name', 'Sarah')
            ->assertJsonPath('user.hasEmail', false)
            ->json('token');

        $this->withToken($token)->getJson('/api/v1/parties')->assertOk()->assertJsonCount(1)->assertJsonPath('0.id', $party->id);
        $this->assertSame(1, $party->guests()->count());
    }

    public function test_the_guest_token_never_opens_an_account_already_linked(): void
    {
        $guest = Guest::factory()->withToken('secret')->create();

        $this->withHeader('X-Guest-Token', 'secret')->postJson("/api/v1/invitations/{$guest->party->link}/account")->assertCreated();
        $this->withHeader('X-Guest-Token', 'secret')->postJson("/api/v1/invitations/{$guest->party->link}/account")
            ->assertConflict()
            ->assertJsonMissingPath('token');

        $this->assertSame(1, $guest->fresh()->user->tokens()->count());
    }

    public function test_after_signing_out_of_a_device_account_the_answer_can_join_a_new_one(): void
    {
        $lost = User::factory()->device()->create();
        $guest = Guest::factory()->for($lost)->withToken('secret')->create();

        $this->withHeader('X-Guest-Token', 'secret')->postJson("/api/v1/invitations/{$guest->party->link}/account")->assertCreated();

        $this->assertFalse($guest->fresh()->user->is($lost));
    }

    public function test_an_account_with_an_email_keeps_its_answer_even_signed_out(): void
    {
        $guest = Guest::factory()->for(User::factory())->withToken('secret')->create();

        $this->withHeader('X-Guest-Token', 'secret')->postJson("/api/v1/invitations/{$guest->party->link}/account")->assertConflict();
    }

    public function test_an_answer_is_needed_first(): void
    {
        $party = Party::factory()->create();
        Guest::factory()->withToken('ailleurs')->create();

        $this->postJson("/api/v1/invitations/{$party->link}/account")->assertForbidden();
        $this->withHeader('X-Guest-Token', 'ailleurs')->postJson("/api/v1/invitations/{$party->link}/account")->assertForbidden();
    }

    public function test_an_answer_from_the_web_joins_the_signed_in_account(): void
    {
        $guest = Guest::factory()->withToken('secret')->create();
        $user = User::factory()->device()->create();
        Sanctum::actingAs($user);

        $this->withHeader('X-Guest-Token', 'secret')->postJson("/api/v1/invitations/{$guest->party->link}/account")
            ->assertOk()
            ->assertJsonPath('token', null)
            ->assertJsonPath('user.id', $user->id);

        $this->assertTrue($guest->fresh()->user->is($user));
    }

    public function test_one_account_holds_one_answer_per_party_and_never_the_hosts_own_party(): void
    {
        $party = Party::factory()->create();
        Guest::factory()->for($party)->withToken('secret')->create();
        $already = User::factory()->device()->create();
        Guest::factory()->for($party)->for($already)->create();

        foreach ([$already, $party->host] as $user) {
            Sanctum::actingAs($user);
            $this->withHeader('X-Guest-Token', 'secret')->postJson("/api/v1/invitations/{$party->link}/account")->assertConflict();
        }
    }

    public function test_guests_with_the_app_are_notified_when_the_poll_ends_and_never_see_the_address(): void
    {
        Bus::fake();
        $party = Party::factory()->poll()->create(['title' => 'Crémaillère']);
        $voter = $this->guestWithPhone($party, null);
        $this->guestWithPhone($party, Rsvp::No);
        Sanctum::actingAs($party->host);

        $this->patchJson("/api/v1/parties/{$party->id}", ['startsAt' => '2027-01-09T21:00:00+01:00', 'address' => '4 place du Marché'])->assertOk();

        Bus::assertDispatchedTimes(SendPushNotification::class, 1);
        Bus::assertDispatched(SendPushNotification::class, fn (SendPushNotification $job): bool => $job->userIds === [$voter->id]
            && $job->title === 'Crémaillère'
            && $job->body === 'C’est fixé : samedi 9 janvier à 21h.'
            && $job->data === ['href' => "/c/{$party->link}"]);
    }

    public function test_an_address_change_is_only_announced_to_those_who_may_see_it(): void
    {
        Bus::fake();
        $party = Party::factory()->create(['address_approval' => true, 'address' => '1 rue A']);
        $approved = $this->guestWithPhone($party, Rsvp::Yes);
        $party->guests()->whereBelongsTo($approved)->update(['approved_at' => now()]);
        $this->guestWithPhone($party, Rsvp::Yes);
        Sanctum::actingAs($party->host);

        $this->patchJson("/api/v1/parties/{$party->id}", ['address' => '4 place du Marché'])->assertOk();

        Bus::assertDispatchedTimes(SendPushNotification::class, 1);
        Bus::assertDispatched(SendPushNotification::class, fn (SendPushNotification $job): bool => $job->userIds === [$approved->id]
            && $job->body === 'L’adresse a été mise à jour.');
    }

    public function test_an_approved_guest_is_notified(): void
    {
        Bus::fake();
        $party = Party::factory()->create(['address_approval' => true, 'address' => '1 rue A']);
        $user = $this->guestWithPhone($party, Rsvp::Yes);
        Sanctum::actingAs($party->host);

        $this->postJson("/api/v1/parties/{$party->id}/guests/{$party->guests()->first()->id}/approval")->assertOk();

        Bus::assertDispatched(SendPushNotification::class, fn (SendPushNotification $job): bool => $job->userIds === [$user->id]
            && ! str_contains($job->body, '1 rue A'));
    }

    private function guestWithPhone(Party $party, ?Rsvp $rsvp): User
    {
        $user = User::factory()->device()->create();
        Guest::factory()->for($party)->for($user)->create(['rsvp' => $rsvp]);
        PushToken::factory()->for($user)->create();

        return $user;
    }
}
