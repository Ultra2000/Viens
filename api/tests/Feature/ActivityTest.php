<?php

namespace Tests\Feature;

use App\Models\GiftExchange;
use App\Models\GiftIdea;
use App\Models\GiftParticipant;
use App\Models\Guest;
use App\Models\Party;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ActivityTest extends TestCase
{
    use RefreshDatabase;

    private User $host;

    private Party $party;

    protected function setUp(): void
    {
        parent::setUp();

        $this->host = User::factory()->device()->create(['name' => 'Fréjus']);
        $this->party = Party::factory()->for($this->host, 'host')->create(['title' => 'Mon anniv']);
    }

    private function activity()
    {
        $this->app['auth']->forgetGuards();
        $this->flushHeaders();
        Sanctum::actingAs($this->host);

        return $this->getJson('/api/v1/me/activity')->assertOk();
    }

    public function test_host_sees_who_answered_with_what_they_bring(): void
    {
        $item = $this->party->items()->create(['label' => 'Boissons', 'quantity' => 6, 'position' => 0]);

        $this->postJson("/api/v1/invitations/{$this->party->code}/response", [
            'name' => 'Sarah', 'rsvp' => 'yes', 'bring' => [['itemId' => $item->id, 'quantity' => 2]],
        ])->assertCreated();

        $this->activity()
            ->assertJsonPath('unread', 1)
            ->assertJsonPath('items.0.title', 'Sarah vient')
            ->assertJsonPath('items.0.detail', 'Mon anniv · ramène : 2 boissons')
            ->assertJsonPath('items.0.kind', 'rsvp')
            ->assertJsonPath('items.0.href', "/soiree/{$this->party->id}")
            ->assertJsonPath('items.0.actor.initials', 'SA')
            ->assertJsonPath('items.0.read', false);
    }

    public function test_changing_ones_mind_replaces_the_unread_line(): void
    {
        $token = $this->postJson("/api/v1/invitations/{$this->party->code}/response", ['name' => 'Sarah', 'rsvp' => 'yes'])
            ->json('guestToken');
        $this->withHeader('X-Guest-Token', $token)
            ->postJson("/api/v1/invitations/{$this->party->code}/response", ['name' => 'Sarah', 'rsvp' => 'no'])
            ->assertOk();

        $this->activity()
            ->assertJsonPath('unread', 1)
            ->assertJsonCount(1, 'items')
            ->assertJsonPath('items.0.title', 'Sarah ne vient pas');
    }

    public function test_host_is_not_told_about_his_own_actions(): void
    {
        Sanctum::actingAs($this->host);
        $this->postJson("/api/v1/invitations/{$this->party->code}/response", ['name' => 'Fréjus', 'rsvp' => 'yes'])
            ->assertCreated();

        $this->activity()->assertJsonPath('unread', 0)->assertJsonCount(0, 'items');
    }

    public function test_gift_votes_and_contributions_are_reported(): void
    {
        $this->party->update(['gift_enabled' => true, 'gift_surprise' => false, 'gift_for' => 'Inès']);
        $idea = GiftIdea::factory()->for($this->party)->create(['label' => 'Appareil photo']);
        $guest = Guest::factory()->for($this->party)->make(['name' => 'Yanis']);
        $token = $guest->issueToken();
        $guest->save();

        $this->withHeader('X-Guest-Token', $token)
            ->postJson("/api/v1/invitations/{$this->party->code}/gift", ['ideaId' => $idea->id, 'amount' => 15])
            ->assertOk();

        $this->activity()
            ->assertJsonPath('unread', 2)
            ->assertJsonFragment(['title' => 'Yanis a voté pour « Appareil photo »'])
            ->assertJsonFragment(['title' => 'Yanis participe 15 €', 'detail' => 'Cadeau de Inès · Mon anniv'])
            ->assertJsonFragment(['href' => "/soiree/{$this->party->id}/cadeau"]);
    }

    public function test_draw_reveals_and_first_wishes_are_reported_once(): void
    {
        $exchange = GiftExchange::factory()->for($this->host, 'host')->create(['title' => 'Noël entre potes']);
        $sarah = GiftParticipant::factory()->for($exchange, 'exchange')->create(['name' => 'Sarah']);
        $yanis = GiftParticipant::factory()->for($exchange, 'exchange')->create(['name' => 'Yanis']);
        $sarah->update(['recipient_id' => $yanis->id]);

        $token = $this->postJson("/api/v1/tirages/{$exchange->code}/claim", ['participantId' => $sarah->id])
            ->json('participantToken');
        $headers = ['X-Gift-Token' => $token];

        $this->withHeaders($headers)->postJson("/api/v1/tirages/{$exchange->code}/reveal")->assertOk();
        $this->withHeaders($headers)->postJson("/api/v1/tirages/{$exchange->code}/reveal")->assertOk();
        $this->withHeaders($headers)->postJson("/api/v1/tirages/{$exchange->code}/wishes", ['wishes' => ['Un livre']])->assertOk();
        $this->withHeaders($headers)->postJson("/api/v1/tirages/{$exchange->code}/wishes", ['wishes' => ['Un livre', 'Du café']])->assertOk();

        $this->activity()
            ->assertJsonPath('unread', 2)
            ->assertJsonCount(2, 'items')
            ->assertJsonFragment(['title' => 'Sarah a écrit sa liste d’envies'])
            ->assertJsonFragment(['title' => 'Sarah a découvert son tirage', 'href' => "/tirage/{$exchange->id}"]);
    }

    public function test_opening_the_feed_marks_everything_read(): void
    {
        $this->postJson("/api/v1/invitations/{$this->party->code}/response", ['name' => 'Sarah', 'rsvp' => 'yes']);
        $this->activity()->assertJsonPath('unread', 1);

        $this->postJson('/api/v1/me/activity/read')->assertNoContent();

        $this->getJson('/api/v1/me/activity')
            ->assertJsonPath('unread', 0)
            ->assertJsonPath('items.0.read', true);
    }

    public function test_each_host_only_sees_his_own_activity(): void
    {
        $this->postJson("/api/v1/invitations/{$this->party->code}/response", ['name' => 'Sarah', 'rsvp' => 'yes']);

        Sanctum::actingAs(User::factory()->device()->create());
        $this->getJson('/api/v1/me/activity')->assertJsonPath('unread', 0)->assertJsonCount(0, 'items');
    }

    public function test_deleting_a_party_removes_its_activity(): void
    {
        $other = Party::factory()->for($this->host, 'host')->create();
        $this->postJson("/api/v1/invitations/{$this->party->code}/response", ['name' => 'Sarah', 'rsvp' => 'yes']);
        $this->postJson("/api/v1/invitations/{$other->code}/response", ['name' => 'Yanis', 'rsvp' => 'yes']);
        $this->party->update(['gift_enabled' => true, 'gift_surprise' => false]);
        $guest = Guest::factory()->for($this->party)->make(['name' => 'Awa']);
        $token = $guest->issueToken();
        $guest->save();
        $this->withHeader('X-Guest-Token', $token)->postJson("/api/v1/invitations/{$this->party->code}/gift", ['amount' => 10]);

        $this->activity()->assertJsonCount(3, 'items');
        $this->deleteJson("/api/v1/parties/{$this->party->id}")->assertNoContent();

        $this->getJson('/api/v1/me/activity')
            ->assertJsonCount(1, 'items')
            ->assertJsonPath('items.0.title', 'Yanis vient');
    }

    public function test_activity_needs_an_account(): void
    {
        $this->getJson('/api/v1/me/activity')->assertUnauthorized();
    }
}
