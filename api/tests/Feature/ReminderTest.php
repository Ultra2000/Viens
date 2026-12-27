<?php

namespace Tests\Feature;

use App\Enums\Rsvp;
use App\Jobs\SendPushNotification;
use App\Models\GiftExchange;
use App\Models\GiftParticipant;
use App\Models\Guest;
use App\Models\Party;
use App\Models\PushToken;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ReminderTest extends TestCase
{
    use RefreshDatabase;

    private User $host;

    private Party $party;

    protected function setUp(): void
    {
        parent::setUp();
        Bus::fake([SendPushNotification::class]);
        $this->host = User::factory()->device()->create(['name' => 'Camille']);
        $this->party = Party::factory()->for($this->host, 'host')->create(['title' => 'Crémaillère']);
    }

    private function guest(string $name, Rsvp $rsvp, bool $account = true): Guest
    {
        $factory = Guest::factory()->for($this->party);

        return ($account ? $factory->for(User::factory()->device()) : $factory)->create(['name' => $name, 'rsvp' => $rsvp]);
    }

    public function test_undecided_guests_with_an_account_get_the_reminder_on_it(): void
    {
        $lina = $this->guest('Lina', Rsvp::Maybe);
        $this->guest('Awa', Rsvp::Maybe, account: false);
        $tom = $this->guest('Tom', Rsvp::Yes);
        PushToken::factory()->for($lina->user)->create();

        Sanctum::actingAs($this->host);
        $this->postJson("/api/v1/parties/{$this->party->id}/reminders", ['about' => 'answer'])
            ->assertOk()
            ->assertExactJson(['sent' => ['Lina'], 'recent' => [], 'withoutAccount' => ['Awa']]);

        Bus::assertDispatchedAfterResponseTimes(SendPushNotification::class, 1);
        $this->assertSame(0, $tom->user->notifications()->count());

        Sanctum::actingAs($lina->user);
        $this->getJson('/api/v1/me/activity')
            ->assertJsonPath('unread', 1)
            ->assertJsonPath('items.0.title', 'Camille te relance : tu viens ?')
            ->assertJsonPath('items.0.href', "/c/{$this->party->link}");
    }

    public function test_the_same_reminder_is_not_sent_twice_within_an_hour(): void
    {
        $lina = $this->guest('Lina', Rsvp::Maybe);
        $url = "/api/v1/parties/{$this->party->id}/reminders";
        Sanctum::actingAs($this->host);

        $this->postJson($url, ['about' => 'answer'])->assertJsonPath('sent', ['Lina']);
        $lina->user->unreadNotifications()->update(['read_at' => now()]);
        $this->postJson($url, ['about' => 'answer'])->assertJsonPath('sent', [])->assertJsonPath('recent', ['Lina']);

        $this->travel(61)->minutes();
        $this->postJson($url, ['about' => 'answer'])->assertJsonPath('sent', ['Lina']);
        $this->assertSame(2, $lina->user->notifications()->count());
    }

    public function test_bring_reminder_goes_to_those_coming_empty_handed(): void
    {
        $tom = $this->guest('Tom', Rsvp::Yes);
        $sarah = $this->guest('Sarah', Rsvp::Yes);
        $this->guest('Lina', Rsvp::Maybe);
        $chips = $this->party->items()->create(['label' => 'Chips', 'quantity' => 1, 'position' => 0]);
        $this->party->items()->create(['label' => 'Glaçons', 'quantity' => 1, 'position' => 1]);
        $chips->claims()->make(['quantity' => 1])->guest()->associate($sarah)->save();

        Sanctum::actingAs($this->host);
        $this->postJson("/api/v1/parties/{$this->party->id}/reminders", ['about' => 'bring'])->assertJsonPath('sent', ['Tom']);

        $detail = $tom->user->notifications()->first()->data['detail'];
        $this->assertStringContainsStringIgnoringCase('glaçons', $detail);
        $this->assertStringNotContainsStringIgnoringCase('chips', $detail);
    }

    public function test_only_the_host_can_remind_and_not_after_the_party(): void
    {
        $url = "/api/v1/parties/{$this->party->id}/reminders";
        Sanctum::actingAs(User::factory()->device()->create());
        $this->postJson($url, ['about' => 'answer'])->assertForbidden();

        Sanctum::actingAs($this->host);
        $this->postJson($url, ['about' => 'autre'])->assertJsonValidationErrors('about');
        $this->party->update(['starts_at' => now()->subDays(2)]);
        $this->postJson($url, ['about' => 'answer'])->assertJsonValidationErrors('about');
    }

    public function test_draw_reminder_reaches_claimed_names_and_party_guests(): void
    {
        $lina = $this->guest('Lina', Rsvp::Yes);
        $this->guest('Sam', Rsvp::Yes);
        $this->guest('Sam', Rsvp::Yes);
        $tom = User::factory()->device()->create();
        $exchange = GiftExchange::factory()->for($this->host, 'host')->create(['party_id' => $this->party->id]);
        $people = collect(['Tom', 'lina', 'Sam', 'Awa'])
            ->map(fn (string $name, int $i) => GiftParticipant::factory()->for($exchange, 'exchange')->create(['name' => $name, 'position' => $i]));

        Sanctum::actingAs($tom);
        $this->postJson("/api/v1/tirages/{$exchange->code}/claim", ['participantId' => $people[0]->id])->assertCreated();

        Sanctum::actingAs($this->host);
        $this->postJson("/api/v1/gift-exchanges/{$exchange->id}/reminders")
            ->assertJsonPath('sent', ['Tom', 'lina'])
            // Deux « Sam » à la soirée : on ne devine pas lequel.
            ->assertJsonPath('withoutAccount', ['Sam', 'Awa']);
        $this->assertSame("/t/{$exchange->code}", $lina->user->notifications()->first()->data['href']);

        // Prénom libéré : ce compte n'y a plus accès.
        $this->postJson("/api/v1/gift-exchanges/{$exchange->id}/participants/{$people[0]->id}/release")->assertOk();
        $this->assertNull($people[0]->fresh()->user_id);

        $this->deleteJson("/api/v1/gift-exchanges/{$exchange->id}")->assertNoContent();
        $this->assertSame(0, $lina->user->notifications()->count());
    }

    public function test_a_message_to_everyone_lands_on_accounts_until_deleted(): void
    {
        $tom = $this->guest('Tom', Rsvp::Yes);
        $no = $this->guest('Lucas', Rsvp::No);

        Sanctum::actingAs($this->host);
        $this->postJson("/api/v1/parties/{$this->party->id}/messages", ['body' => 'On commence à 21h'])->assertCreated();

        $this->assertSame('On commence à 21h', $tom->user->notifications()->first()->data['detail']);
        $this->assertSame(0, $no->user->notifications()->count());

        $message = $this->party->messages()->first();
        $this->deleteJson("/api/v1/parties/{$this->party->id}/messages/{$message->id}")->assertOk();
        $this->assertSame(0, $tom->user->notifications()->count());
    }

    public function test_deleting_the_party_clears_reminders_received_by_guests(): void
    {
        $lina = $this->guest('Lina', Rsvp::Maybe);
        Sanctum::actingAs($this->host);
        $this->postJson("/api/v1/parties/{$this->party->id}/reminders", ['about' => 'answer'])->assertOk();

        $this->deleteJson("/api/v1/parties/{$this->party->id}")->assertOk();

        // Il ne reste que l'annonce de l'annulation.
        $this->assertSame(["cancelled:{$this->party->id}"], $lina->user->notifications->pluck('data.key')->all());
    }
}
