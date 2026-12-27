<?php

namespace Tests\Feature;

use App\Models\GiftExchange;
use App\Models\GiftParticipant;
use App\Models\Party;
use App\Models\User;
use App\Support\GiftDraw;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class GiftExchangeTest extends TestCase
{
    use RefreshDatabase;

    /**
     * @return array<string, mixed>
     */
    private function payload(array $overrides = []): array
    {
        return [
            'title' => 'Noël entre potes',
            'theme' => 'noel',
            'budget' => 20,
            'exchangeAt' => now()->addDays(20)->toIso8601String(),
            'hostTakesPart' => true,
            'participants' => ['Ines', 'Yanis', 'Sarah', 'Mehdi', 'Awa'],
            'exclusions' => [['Ines', 'Yanis']],
            ...$overrides,
        ];
    }

    public function test_host_launches_a_draw_where_everyone_gives_to_someone_else(): void
    {
        $host = User::factory()->device()->create(['name' => 'Fréjus']);
        Sanctum::actingAs($host);

        $response = $this->postJson('/api/v1/gift-exchanges', $this->payload())
            ->assertCreated()
            ->assertJsonPath('title', 'Noël entre potes')
            ->assertJsonPath('budget', 20)
            ->assertJsonCount(6, 'participants')
            ->assertJsonPath('participants.0.name', 'Fréjus')
            ->assertJsonPath('participants.0.isHost', true)
            ->assertJsonPath('participants.0.claimed', true)
            ->assertJsonPath('participants.1.claimed', false)
            ->assertJsonPath('exclusions.0', ['Ines', 'Yanis']);

        $this->assertStringNotContainsString('recipient', $response->getContent());

        $participants = GiftParticipant::all();
        $recipients = $participants->pluck('recipient_id');
        $this->assertCount(6, $recipients->filter()->unique());
        $participants->each(fn (GiftParticipant $p) => $this->assertNotSame($p->id, $p->recipient_id));

        $ines = $participants->firstWhere('name', 'Ines');
        $yanis = $participants->firstWhere('name', 'Yanis');
        $this->assertNotSame($yanis->id, $ines->recipient_id);
        $this->assertNotSame($ines->id, $yanis->recipient_id);
    }

    public function test_draw_respects_exclusions_and_avoids_mutual_pairs(): void
    {
        foreach (range(1, 50) as $_) {
            $assignment = GiftDraw::assign([1, 2, 3, 4, 5], [[1, 2], [3, 4]]);

            $this->assertNotNull($assignment);
            $this->assertEqualsCanonicalizing([1, 2, 3, 4, 5], array_values($assignment));
            foreach ($assignment as $giver => $recipient) {
                $this->assertNotSame($giver, $recipient);
                $this->assertNotContains([$giver, $recipient], [[1, 2], [2, 1], [3, 4], [4, 3]]);
                $this->assertNotSame($giver, $assignment[$recipient], 'Paire mutuelle');
            }
        }
    }

    public function test_impossible_exclusions_are_refused_and_nothing_is_saved(): void
    {
        Sanctum::actingAs(User::factory()->device()->create(['name' => 'Fréjus']));

        $this->postJson('/api/v1/gift-exchanges', $this->payload([
            'participants' => ['Ines', 'Yanis'],
            'exclusions' => [['Fréjus', 'Ines'], ['Fréjus', 'Yanis']],
        ]))->assertJsonValidationErrors(['exclusions' => 'aucun tirage n’est possible']);

        $this->assertDatabaseCount('gift_exchanges', 0);
        $this->assertDatabaseCount('gift_participants', 0);
    }

    public function test_participants_must_be_at_least_three_with_distinct_names(): void
    {
        Sanctum::actingAs(User::factory()->device()->create(['name' => 'Fréjus']));

        $this->postJson('/api/v1/gift-exchanges', $this->payload(['participants' => ['Ines'], 'exclusions' => []]))
            ->assertJsonValidationErrors(['participants' => 'au moins 3']);

        $this->postJson('/api/v1/gift-exchanges', $this->payload(['participants' => ['Ines', 'inès ', 'Ines'], 'exclusions' => []]))
            ->assertJsonValidationErrors(['participants' => 'même prénom']);

        $this->postJson('/api/v1/gift-exchanges', $this->payload(['participants' => ['Ines', 'fréjus'], 'exclusions' => []]))
            ->assertJsonValidationErrors(['participants' => 'même prénom']);

        $this->postJson('/api/v1/gift-exchanges', $this->payload(['exclusions' => [['Ines', 'Paul']]]))
            ->assertJsonValidationErrors(['exclusions' => 'ne participe pas']);
    }

    public function test_host_can_stay_out_of_the_draw(): void
    {
        Sanctum::actingAs(User::factory()->device()->create(['name' => 'Fréjus']));

        $this->postJson('/api/v1/gift-exchanges', $this->payload(['hostTakesPart' => false]))
            ->assertCreated()
            ->assertJsonCount(5, 'participants')
            ->assertJsonPath('participants.0.name', 'Ines')
            ->assertJsonPath('participants.0.isHost', false);
    }

    public function test_exchange_can_take_place_at_one_of_my_parties(): void
    {
        $host = User::factory()->device()->create();
        $party = Party::factory()->for($host, 'host')->create(['title' => 'Soirée chez Ines']);
        Sanctum::actingAs($host);

        $this->postJson('/api/v1/gift-exchanges', $this->payload(['partyId' => $party->id]))
            ->assertCreated()
            ->assertJsonPath('party.title', 'Soirée chez Ines')
            ->assertJsonPath('exchangeAt', $party->starts_at->toIso8601String());

        $someoneElses = Party::factory()->create();
        $this->postJson('/api/v1/gift-exchanges', $this->payload(['partyId' => $someoneElses->id]))
            ->assertJsonValidationErrors('partyId');
    }

    public function test_host_lists_follows_and_deletes_his_draws(): void
    {
        $host = User::factory()->device()->create();
        $exchange = GiftExchange::factory()->for($host, 'host')->create();
        GiftParticipant::factory()->for($exchange, 'exchange')->create(['revealed_at' => now(), 'wishes' => ['Un livre']]);
        GiftExchange::factory()->create();
        Sanctum::actingAs($host);

        $this->getJson('/api/v1/gift-exchanges')->assertOk()->assertJsonCount(1)->assertJsonPath('0.id', $exchange->id);
        $this->getJson("/api/v1/gift-exchanges/{$exchange->id}")
            ->assertOk()
            ->assertJsonPath('participants.0.revealed', true)
            ->assertJsonPath('participants.0.wishesCount', 1)
            ->assertJsonPath('shareUrl', 'https://kichill.com/t/'.$exchange->code);

        $this->deleteJson("/api/v1/gift-exchanges/{$exchange->id}")->assertNoContent();
        $this->assertModelMissing($exchange);
    }

    public function test_other_users_cannot_see_or_delete_a_draw(): void
    {
        $exchange = GiftExchange::factory()->create();
        Sanctum::actingAs(User::factory()->device()->create());

        $this->getJson("/api/v1/gift-exchanges/{$exchange->id}")->assertForbidden();
        $this->deleteJson("/api/v1/gift-exchanges/{$exchange->id}")->assertForbidden();
    }
}
