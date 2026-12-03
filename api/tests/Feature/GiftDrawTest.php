<?php

namespace Tests\Feature;

use App\Models\GiftExchange;
use App\Models\GiftParticipant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class GiftDrawTest extends TestCase
{
    use RefreshDatabase;

    private GiftExchange $exchange;

    private User $host;

    /** @var array<string, GiftParticipant> */
    private array $people = [];

    protected function setUp(): void
    {
        parent::setUp();

        $this->host = User::factory()->device()->create(['name' => 'Fréjus']);
        $this->exchange = GiftExchange::factory()->for($this->host, 'host')->create();

        foreach (['Fréjus', 'Sarah', 'Yanis'] as $i => $name) {
            $this->people[$name] = GiftParticipant::factory()->for($this->exchange, 'exchange')->create([
                'name' => $name,
                'position' => $i,
            ]);
        }
        $this->people['Fréjus']->user()->associate($this->host);
        $this->people['Fréjus']->claimed_at = now();

        // Fréjus → Sarah → Yanis → Fréjus
        $this->people['Fréjus']->recipient_id = $this->people['Sarah']->id;
        $this->people['Sarah']->recipient_id = $this->people['Yanis']->id;
        $this->people['Yanis']->recipient_id = $this->people['Fréjus']->id;
        foreach ($this->people as $p) {
            $p->save();
        }
    }

    private function url(string $path = ''): string
    {
        return "/api/v1/tirages/{$this->exchange->code}".$path;
    }

    private function claim(string $name): string
    {
        return $this->postJson($this->url('/claim'), ['participantId' => $this->people[$name]->id])
            ->assertCreated()
            ->json('participantToken');
    }

    public function test_anyone_with_the_link_sees_the_names_but_no_draw(): void
    {
        $response = $this->getJson($this->url())
            ->assertOk()
            ->assertJsonPath('title', 'Noël entre potes')
            ->assertJsonPath('host.name', 'Fréjus')
            ->assertJsonCount(3, 'participants')
            ->assertJsonPath('participants.0.claimed', true)
            ->assertJsonPath('participants.1.claimed', false)
            ->assertJsonPath('me', null);

        $this->assertStringNotContainsString('recipient', $response->getContent());
    }

    public function test_participant_claims_their_name_then_opens_their_draw(): void
    {
        $token = $this->claim('Sarah');

        $this->withHeader('X-Gift-Token', $token)->getJson($this->url())
            ->assertJsonPath('me.name', 'Sarah')
            ->assertJsonPath('me.revealed', false)
            ->assertJsonPath('me.recipient', null);

        $this->people['Yanis']->update(['wishes' => ['Un bon polar']]);

        $this->withHeader('X-Gift-Token', $token)->postJson($this->url('/reveal'))
            ->assertOk()
            ->assertJsonPath('me.revealed', true)
            ->assertJsonPath('me.recipient.name', 'Yanis')
            ->assertJsonPath('me.recipient.wishes', ['Un bon polar']);

        $this->assertNotNull($this->people['Sarah']->fresh()->revealed_at);
    }

    public function test_a_name_can_only_be_claimed_once(): void
    {
        $this->claim('Sarah');

        $this->postJson($this->url('/claim'), ['participantId' => $this->people['Sarah']->id])
            ->assertJsonValidationErrors(['participantId' => 'déjà choisi']);
        $this->postJson($this->url('/claim'), ['participantId' => $this->people['Fréjus']->id])
            ->assertJsonValidationErrors('participantId');
    }

    public function test_claiming_a_participant_of_another_draw_fails(): void
    {
        $other = GiftParticipant::factory()->create();

        $this->postJson($this->url('/claim'), ['participantId' => $other->id])
            ->assertJsonValidationErrors(['participantId' => 'ne fait pas partie']);
    }

    public function test_wishes_are_saved_cleaned_and_shown_to_the_giver(): void
    {
        $sarah = $this->claim('Sarah');
        $yanis = $this->claim('Yanis');

        $this->withHeader('X-Gift-Token', $yanis)
            ->postJson($this->url('/wishes'), ['wishes' => [' Un bon polar ', 'un bon polar', 'Du café']])
            ->assertOk()
            ->assertJsonPath('me.wishes', ['Un bon polar', 'Du café']);

        $this->withHeader('X-Gift-Token', $sarah)->postJson($this->url('/reveal'))
            ->assertJsonPath('me.recipient.wishes', ['Un bon polar', 'Du café']);

        $this->withHeader('X-Gift-Token', $yanis)
            ->postJson($this->url('/wishes'), ['wishes' => array_fill(0, 11, 'x')])
            ->assertJsonValidationErrors('wishes');
    }

    public function test_host_is_recognised_by_his_account_and_discovers_his_draw_like_everyone(): void
    {
        Sanctum::actingAs($this->host);

        $this->getJson($this->url())
            ->assertJsonPath('me.name', 'Fréjus')
            ->assertJsonPath('me.recipient', null);

        $this->postJson($this->url('/reveal'))->assertJsonPath('me.recipient.name', 'Sarah');

        // Le suivi ne dit jamais qui offre à qui.
        $follow = $this->getJson("/api/v1/gift-exchanges/{$this->exchange->id}")
            ->assertJsonPath('participants.0.revealed', true);
        $this->assertStringNotContainsString('recipient', $follow->getContent());
    }

    public function test_reveal_and_wishes_need_to_know_who_you_are(): void
    {
        $this->postJson($this->url('/reveal'))->assertForbidden();
        $this->postJson($this->url('/wishes'), ['wishes' => ['Un livre']])->assertForbidden();
        $this->withHeader('X-Gift-Token', 'faux')->postJson($this->url('/reveal'))->assertForbidden();
    }

    public function test_unknown_code_is_not_found(): void
    {
        $this->getJson('/api/v1/tirages/zzzzzz')->assertNotFound();
    }
}
