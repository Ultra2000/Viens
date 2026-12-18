<?php

namespace Tests\Feature;

use App\Enums\Rsvp;
use App\Models\BringClaim;
use App\Models\BringItem;
use App\Models\Guest;
use App\Models\Party;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PartyTest extends TestCase
{
    use RefreshDatabase;

    public function test_party_routes_require_a_token(): void
    {
        $this->getJson('/api/v1/parties')->assertUnauthorized();
        $this->postJson('/api/v1/parties', [])->assertUnauthorized();
    }

    public function test_index_lists_my_parties_and_the_ones_i_answered_but_not_others(): void
    {
        $me = User::factory()->device()->create();
        $hosted = Party::factory()->for($me, 'host')->create();
        $answered = Party::factory()->create();
        Guest::factory()->for($answered)->for($me)->create(['rsvp' => Rsvp::Yes]);
        $unrelated = Party::factory()->create();
        Sanctum::actingAs($me);

        $response = $this->getJson('/api/v1/parties')->assertOk();

        $this->assertEqualsCanonicalizing([$hosted->id, $answered->id], $response->collect()->pluck('id')->all());
        $response->assertJsonMissing(['id' => $unrelated->id]);
    }

    public function test_answered_party_shows_my_answer_but_not_the_guest_list(): void
    {
        $me = User::factory()->device()->create();
        $party = Party::factory()->create();
        $mine = Guest::factory()->for($party)->for($me)->create(['rsvp' => Rsvp::Yes]);
        $cake = BringItem::factory()->for($party)->create(['label' => 'Le gâteau']);
        BringClaim::factory()->for($cake, 'item')->for($mine)->create();
        Guest::factory()->for($party)->create();
        Sanctum::actingAs($me);

        $this->getJson('/api/v1/parties')
            ->assertOk()
            ->assertJsonPath('0.isHost', false)
            ->assertJsonPath('0.me.rsvp', 'yes')
            ->assertJsonPath('0.me.bring', 'le gâteau')
            ->assertJsonPath('0.guests', [])
            ->assertJsonPath('0.counts.yes', 2);
    }

    public function test_host_creates_a_party_with_a_fixed_date_and_an_empty_bring_list(): void
    {
        Sanctum::actingAs(User::factory()->device()->create());
        $date = now()->addDays(10)->setTime(20, 0)->toIso8601String();

        $response = $this->postJson('/api/v1/parties', $this->payload(['dates' => [$date]]));

        $response->assertCreated()
            ->assertJsonPath('title', 'Crémaillère')
            ->assertJsonPath('isHost', true)
            ->assertJsonPath('dateOptions', null)
            ->assertJsonPath('bringEnabled', true)
            ->assertJsonCount(0, 'items');
        // Le lien porte un identifiant long ; le code court, à part, n'est montré qu'à l'organisateur.
        $this->assertMatchesRegularExpression('/^[a-z2-9]{20}$/', $response->json('code'));
        $this->assertMatchesRegularExpression('/^[a-z2-9]{5}$/', $response->json('shortCode'));
        $this->assertStringEndsWith('/c/'.$response->json('code'), $response->json('shareUrl'));
    }

    public function test_dates_sent_with_an_offset_are_stored_in_utc(): void
    {
        $host = User::factory()->device()->create();
        Sanctum::actingAs($host);
        $paris = now('Europe/Paris')->addDays(10)->setTime(20, 0);

        $created = $this->postJson('/api/v1/parties', $this->payload(['dates' => [$paris->toIso8601String()]]))
            ->assertCreated()
            ->assertJsonPath('at', $paris->copy()->utc()->toIso8601String());

        $later = $paris->copy()->addDay();
        $this->patchJson("/api/v1/parties/{$created->json('id')}", ['startsAt' => $later->toIso8601String()])
            ->assertOk()
            ->assertJsonPath('at', $later->copy()->utc()->toIso8601String());
    }

    public function test_host_creates_a_party_with_a_date_poll(): void
    {
        Sanctum::actingAs(User::factory()->device()->create());

        $this->postJson('/api/v1/parties', $this->payload([
            'poll' => true,
            'dates' => [now()->addDays(10)->toIso8601String(), now()->addDays(3)->toIso8601String()],
            'bringEnabled' => false,
        ]))
            ->assertCreated()
            ->assertJsonPath('at', null)
            ->assertJsonCount(2, 'dateOptions')
            ->assertJsonPath('pollRespondents', 0)
            ->assertJsonCount(0, 'items');
    }

    public function test_poll_needs_at_least_two_dates_and_fixed_date_exactly_one(): void
    {
        Sanctum::actingAs(User::factory()->device()->create());
        $soon = now()->addDays(3)->toIso8601String();
        $later = now()->addDays(4)->toIso8601String();

        $this->postJson('/api/v1/parties', $this->payload(['poll' => true, 'dates' => [$soon]]))
            ->assertJsonValidationErrors('dates');
        $this->postJson('/api/v1/parties', $this->payload(['poll' => false, 'dates' => [$soon, $later]]))
            ->assertJsonValidationErrors('dates');
    }

    public function test_dates_in_the_past_are_rejected(): void
    {
        Sanctum::actingAs(User::factory()->device()->create());

        $this->postJson('/api/v1/parties', $this->payload(['dates' => [now()->subDay()->toIso8601String()]]))
            ->assertJsonValidationErrors('dates.0');
    }

    public function test_host_sees_guests_and_address(): void
    {
        $host = User::factory()->device()->create();
        $party = Party::factory()->for($host, 'host')->create(['address' => '12 rue des Lilas']);
        Guest::factory()->for($party)->count(2)->create();
        Guest::factory()->for($party)->rsvp(Rsvp::Maybe)->create();
        Sanctum::actingAs($host);

        $this->getJson("/api/v1/parties/{$party->id}")
            ->assertOk()
            ->assertJsonPath('address', '12 rue des Lilas')
            ->assertJsonCount(3, 'guests')
            ->assertJsonPath('counts', ['yes' => 2, 'maybe' => 1, 'no' => 0]);
    }

    public function test_other_users_cannot_see_change_or_delete_a_party(): void
    {
        $party = Party::factory()->create();
        Sanctum::actingAs(User::factory()->device()->create());

        $this->getJson("/api/v1/parties/{$party->id}")->assertForbidden();
        $this->patchJson("/api/v1/parties/{$party->id}", ['title' => 'Piratée'])->assertForbidden();
        $this->deleteJson("/api/v1/parties/{$party->id}")->assertForbidden();
        $this->assertSame($party->title, $party->fresh()->title);
    }

    public function test_host_fixes_the_date_of_a_poll(): void
    {
        $host = User::factory()->device()->create();
        $party = Party::factory()->for($host, 'host')->poll()->create();
        $chosen = $party->dateOptions()->first()->starts_at;
        Sanctum::actingAs($host);

        $this->patchJson("/api/v1/parties/{$party->id}", ['startsAt' => $chosen->toIso8601String()])
            ->assertOk()
            ->assertJsonPath('at', $chosen->toIso8601String())
            ->assertJsonPath('dateOptions', null);
    }

    public function test_host_edits_the_details_of_a_party(): void
    {
        $host = User::factory()->device()->create();
        $party = Party::factory()->for($host, 'host')->create(['bring_enabled' => false]);
        Sanctum::actingAs($host);

        $this->patchJson("/api/v1/parties/{$party->id}", [
            'title' => 'Crémaillère 2.0',
            'color' => 'lime',
            'place' => 'Chez Fréjus',
            'city' => 'Juvisy-sur-Orge',
            'address' => '12 rue des Lilas',
            'description' => 'Apporte tes chaussons.',
            'kittyEnabled' => true,
            'kittyUrl' => 'https://lydia.example/cremaillere',
        ])
            ->assertOk()
            ->assertJsonPath('title', 'Crémaillère 2.0')
            ->assertJsonPath('color', 'lime')
            ->assertJsonPath('address', '12 rue des Lilas')
            ->assertJsonPath('description', 'Apporte tes chaussons.')
            ->assertJsonPath('kittyUrl', 'https://lydia.example/cremaillere');
    }

    public function test_host_deletes_a_party(): void
    {
        $host = User::factory()->device()->create();
        $party = Party::factory()->for($host, 'host')->create();
        Sanctum::actingAs($host);

        $this->deleteJson("/api/v1/parties/{$party->id}")->assertNoContent();

        $this->assertModelMissing($party);
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    public function test_a_new_party_can_start_from_an_old_one_with_its_bring_list(): void
    {
        $me = User::factory()->device()->create();
        $old = Party::factory()->for($me, 'host')->create();
        BringItem::factory()->for($old)->create(['label' => 'Boissons', 'quantity' => 6, 'position' => 0]);
        BringItem::factory()->for($old)->create(['label' => 'Chips', 'quantity' => 3, 'position' => 1]);
        Sanctum::actingAs($me);

        $this->postJson('/api/v1/parties', $this->payload(['title' => 'Crémaillère, le retour', 'fromPartyId' => $old->id, 'copyItems' => true]))
            ->assertCreated()
            ->assertJsonPath('title', 'Crémaillère, le retour')
            ->assertJsonCount(2, 'items')
            ->assertJsonPath('items.0.label', 'Boissons')
            ->assertJsonPath('items.0.quantity', 6);

        $this->assertSame(2, $old->items()->count());
    }

    public function test_the_bring_list_is_not_copied_when_asked_not_to(): void
    {
        $me = User::factory()->device()->create();
        $old = Party::factory()->for($me, 'host')->create();
        BringItem::factory()->for($old)->create();
        Sanctum::actingAs($me);

        $this->postJson('/api/v1/parties', $this->payload(['fromPartyId' => $old->id, 'copyItems' => false]))
            ->assertCreated()
            ->assertJsonCount(0, 'items');
    }

    public function test_you_cannot_start_from_someone_elses_party(): void
    {
        $theirs = Party::factory()->create();
        Sanctum::actingAs(User::factory()->device()->create());

        $this->postJson('/api/v1/parties', $this->payload(['fromPartyId' => $theirs->id, 'copyItems' => true]))
            ->assertJsonValidationErrors('fromPartyId');
    }

    private function payload(array $overrides = []): array
    {
        return [
            'title' => 'Crémaillère',
            'color' => 'pink',
            'kind' => 'cremaillere',
            'poll' => false,
            'dates' => [now()->addDays(10)->toIso8601String()],
            'place' => 'Chez moi',
            'bringEnabled' => true,
            'kittyEnabled' => false,
            ...$overrides,
        ];
    }
}
