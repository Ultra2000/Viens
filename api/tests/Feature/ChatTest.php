<?php

namespace Tests\Feature;

use App\Enums\Rsvp;
use App\Jobs\SendPushNotification;
use App\Models\BringItem;
use App\Models\ChatMessage;
use App\Models\Guest;
use App\Models\Party;
use App\Models\PushToken;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ChatTest extends TestCase
{
    use RefreshDatabase;

    private function url(Party $party, string $path = ''): string
    {
        return "/api/v1/invitations/{$party->code}/chat{$path}";
    }

    public function test_someone_who_has_not_answered_cannot_read_the_chat(): void
    {
        $party = Party::factory()->create();

        $this->getJson($this->url($party))
            ->assertForbidden()
            ->assertJsonPath('message', 'Réponds d’abord à l’invitation pour rejoindre la discussion.');
    }

    public function test_a_guest_writes_and_everyone_sees_it_in_order(): void
    {
        $party = Party::factory()->create();
        $awa = Guest::factory()->for($party)->withToken('awa')->create(['name' => 'Awa']);
        Guest::factory()->for($party)->rsvp(Rsvp::No)->create();
        ChatMessage::factory()->by($awa)->create(['body' => 'Premier']);

        $this->withHeader('X-Guest-Token', 'awa')
            ->postJson($this->url($party), ['body' => '  Quelqu’un passe par Carrefour ?  '])
            ->assertCreated()
            ->assertJsonPath('people', 2)
            ->assertJsonPath('me.name', 'Awa')
            ->assertJsonPath('messages.0.body', 'Premier')
            ->assertJsonPath('messages.1.body', 'Quelqu’un passe par Carrefour ?')
            ->assertJsonPath('messages.1.mine', true)
            ->assertJsonPath('messages.1.author.initials', 'AW');

        Sanctum::actingAs($party->host);
        $this->getJson($this->url($party))
            ->assertOk()
            ->assertJsonPath('me.isHost', true)
            ->assertJsonPath('partyId', $party->id)
            ->assertJsonPath('messages.1.mine', false);
    }

    public function test_the_host_and_the_guests_with_the_app_get_a_push_but_not_the_author(): void
    {
        Bus::fake();
        $party = Party::factory()->create();
        PushToken::factory()->for($party->host)->create();
        $sarah = User::factory()->create();
        PushToken::factory()->for($sarah)->create();
        Guest::factory()->for($party)->create(['user_id' => $sarah->id]);
        Guest::factory()->for($party)->withToken('awa')->create(['name' => 'Awa']);

        $this->withHeader('X-Guest-Token', 'awa')->postJson($this->url($party), ['body' => 'Je passe à 19h'])->assertCreated();

        Bus::assertDispatched(SendPushNotification::class, fn (SendPushNotification $job): bool => collect($job->userIds)->sort()->values()->all() === collect([$party->user_id, $sarah->id])->sort()->values()->all()
            && $job->body === 'Awa : Je passe à 19h'
            && $job->data['href'] === "/c/{$party->code}/discussion");
    }

    public function test_answering_writes_events_in_the_chat_only_when_something_changes(): void
    {
        $party = Party::factory()->create(['max_plus_ones' => 2]);
        $dessert = BringItem::factory()->for($party)->create(['label' => 'Dessert', 'quantity' => 1]);

        $token = $this->postJson("/api/v1/invitations/{$party->code}/response", [
            'name' => 'Yanis', 'rsvp' => 'yes', 'plusOnes' => 1, 'bring' => [['itemId' => $dessert->id, 'quantity' => 1]],
        ])->json('guestToken');

        $this->withHeader('X-Guest-Token', $token)
            ->postJson("/api/v1/invitations/{$party->code}/response", [
                'name' => 'Yanis', 'rsvp' => 'yes', 'plusOnes' => 1, 'bring' => [['itemId' => $dessert->id, 'quantity' => 1]],
            ])->assertOk();

        $this->assertSame(
            ['Yanis vient avec 1 personne', 'Yanis ramène dessert'],
            $party->chatMessages()->where('kind', ChatMessage::EVENT)->orderBy('id')->pluck('body')->all(),
        );
    }

    public function test_a_poll_is_created_and_each_person_votes_once(): void
    {
        $party = Party::factory()->create();
        Guest::factory()->for($party)->withToken('sarah')->create(['name' => 'Sarah']);
        Guest::factory()->for($party)->withToken('awa')->create(['name' => 'Awa']);

        $poll = $this->withHeader('X-Guest-Token', 'sarah')
            ->postJson($this->url($party), ['poll' => ['question' => 'On commande quoi à minuit ?', 'options' => ['Pizzas', 'Sushis']]])
            ->assertCreated()
            ->assertJsonPath('messages.0.kind', 'poll')
            ->assertJsonPath('messages.0.poll.options.1.label', 'Sushis')
            ->json('messages.0');

        [$pizzas, $sushis] = array_column($poll['poll']['options'], 'id');

        $this->withHeader('X-Guest-Token', 'awa')->postJson($this->url($party, "/{$poll['id']}/vote"), ['optionId' => $pizzas])->assertOk();
        $this->withHeader('X-Guest-Token', 'awa')->postJson($this->url($party, "/{$poll['id']}/vote"), ['optionId' => $sushis])
            ->assertOk()
            ->assertJsonPath('messages.0.poll.total', 1)
            ->assertJsonPath('messages.0.poll.options.0.votes', 0)
            ->assertJsonPath('messages.0.poll.options.1.votes', 1)
            ->assertJsonPath('messages.0.poll.options.1.mine', true);
    }

    public function test_a_poll_needs_at_least_two_options(): void
    {
        $party = Party::factory()->create();
        Guest::factory()->for($party)->withToken('awa')->create();

        $this->withHeader('X-Guest-Token', 'awa')
            ->postJson($this->url($party), ['poll' => ['question' => 'Pizza ?', 'options' => ['Oui']]])
            ->assertJsonValidationErrors(['poll.options' => 'Il faut au moins 2 choix.']);
    }

    public function test_only_the_host_pins_a_message_and_only_one_stays_pinned(): void
    {
        $party = Party::factory()->create();
        $awa = Guest::factory()->for($party)->withToken('awa')->create();
        [$first, $second] = ChatMessage::factory()->count(2)->by($awa)->create();

        $this->withHeader('X-Guest-Token', 'awa')->postJson($this->url($party, "/{$first->id}/pin"))->assertForbidden();

        Sanctum::actingAs($party->host);
        $this->postJson($this->url($party, "/{$first->id}/pin"))->assertJsonPath('pinned.id', (string) $first->id);
        $this->postJson($this->url($party, "/{$second->id}/pin"))->assertJsonPath('pinned.id', (string) $second->id);
        $this->postJson($this->url($party, "/{$second->id}/pin"))->assertJsonPath('pinned', null);
    }

    public function test_a_guest_removes_their_own_message_but_not_someone_elses(): void
    {
        $party = Party::factory()->create();
        $awa = Guest::factory()->for($party)->withToken('awa')->create();
        $mine = ChatMessage::factory()->by($awa)->create();
        $other = ChatMessage::factory()->by(Guest::factory()->for($party)->create())->create();

        $this->withHeader('X-Guest-Token', 'awa')->deleteJson($this->url($party, "/{$other->id}"))->assertForbidden();
        $this->withHeader('X-Guest-Token', 'awa')->deleteJson($this->url($party, "/{$mine->id}"))->assertOk();

        $this->assertModelMissing($mine);
        $this->assertModelExists($other);
    }

    public function test_a_message_of_another_party_is_not_found(): void
    {
        $party = Party::factory()->create();
        Guest::factory()->for($party)->withToken('awa')->create();
        $elsewhere = ChatMessage::factory()->create();

        $this->withHeader('X-Guest-Token', 'awa')->deleteJson($this->url($party, "/{$elsewhere->id}"))->assertNotFound();
    }
}
