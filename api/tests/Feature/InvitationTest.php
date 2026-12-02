<?php

namespace Tests\Feature;

use App\Enums\Rsvp;
use App\Models\BringItem;
use App\Models\Guest;
use App\Models\Party;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class InvitationTest extends TestCase
{
    use RefreshDatabase;

    public function test_anyone_with_the_link_sees_the_invitation_but_not_the_address(): void
    {
        $party = Party::factory()->create(['address' => '12 rue des Lilas', 'kitty_url' => 'https://lydia.example/abc']);

        $this->getJson("/api/v1/invitations/{$party->code}")
            ->assertOk()
            ->assertJsonPath('title', $party->title)
            ->assertJsonPath('address', null)
            ->assertJsonPath('kittyUrl', null)
            ->assertJsonPath('me', null)
            ->assertJsonMissingPath('guests');
    }

    public function test_unknown_code_returns_404(): void
    {
        $this->getJson('/api/v1/invitations/zzzzz')->assertNotFound();
    }

    public function test_answering_creates_a_guest_and_reveals_the_address(): void
    {
        $party = Party::factory()->create(['address' => '12 rue des Lilas']);
        $item = BringItem::factory()->for($party)->create(['label' => 'Glaçons']);

        $response = $this->postJson("/api/v1/invitations/{$party->code}/response", [
            'name' => 'Awa', 'rsvp' => 'yes', 'itemId' => $item->id,
        ]);

        $response->assertCreated()
            ->assertJsonPath('invitation.address', '12 rue des Lilas')
            ->assertJsonPath('invitation.me.rsvp', 'yes')
            ->assertJsonPath('invitation.items.0.takenBy', 'Awa')
            ->assertJsonPath('invitation.items.0.mine', true);
        $this->assertSame(48, strlen($response->json('guestToken')));
        $this->assertSame('Ramène : glaçons', $party->guests()->first()->note);
    }

    public function test_the_guest_token_lets_the_guest_change_their_answer_and_frees_their_item(): void
    {
        $party = Party::factory()->create();
        $guest = Guest::factory()->for($party)->withToken('secret-awa')->create(['name' => 'Awa']);
        $item = BringItem::factory()->for($party)->create(['guest_id' => $guest->id]);

        $this->withHeader('X-Guest-Token', 'secret-awa')
            ->postJson("/api/v1/invitations/{$party->code}/response", ['name' => 'Awa', 'rsvp' => 'no'])
            ->assertOk()
            ->assertJsonPath('guestToken', null)
            ->assertJsonPath('invitation.me.rsvp', 'no');

        $this->assertSame(1, $party->guests()->count());
        $this->assertNull($item->fresh()->guest_id);
    }

    public function test_a_guest_cannot_take_an_item_already_taken_by_someone_else(): void
    {
        $party = Party::factory()->create();
        $item = BringItem::factory()->for($party)->create(['guest_id' => Guest::factory()->for($party)]);

        $this->postJson("/api/v1/invitations/{$party->code}/response", [
            'name' => 'Awa', 'rsvp' => 'yes', 'itemId' => $item->id,
        ])->assertJsonValidationErrors('itemId');

        $this->assertSame(1, $party->guests()->count());
    }

    public function test_a_guest_cannot_take_an_item_from_another_party(): void
    {
        $party = Party::factory()->create();
        $otherItem = BringItem::factory()->create();

        $this->postJson("/api/v1/invitations/{$party->code}/response", [
            'name' => 'Awa', 'rsvp' => 'yes', 'itemId' => $otherItem->id,
        ])->assertJsonValidationErrors('itemId');

        $this->assertNull($otherItem->fresh()->guest_id);
    }

    public function test_a_token_from_another_party_is_not_accepted(): void
    {
        $party = Party::factory()->create();
        Guest::factory()->withToken('secret-awa')->create();

        $this->withHeader('X-Guest-Token', 'secret-awa')
            ->getJson("/api/v1/invitations/{$party->code}")
            ->assertJsonPath('me', null)
            ->assertJsonPath('address', null);
    }

    public function test_a_signed_in_user_who_answers_finds_the_party_in_their_list(): void
    {
        $party = Party::factory()->create();
        $me = User::factory()->device()->create();
        Sanctum::actingAs($me);

        $this->postJson("/api/v1/invitations/{$party->code}/response", ['name' => 'Fréjus', 'rsvp' => 'maybe'])
            ->assertCreated();

        $this->getJson('/api/v1/parties')->assertJsonPath('0.id', $party->id);
    }

    public function test_host_opening_their_own_link_is_flagged(): void
    {
        $host = User::factory()->device()->create();
        $party = Party::factory()->for($host, 'host')->create();
        Sanctum::actingAs($host);

        $this->getJson("/api/v1/invitations/{$party->code}")->assertJsonPath('isHost', true);
    }

    public function test_voting_records_the_dates_and_can_be_changed(): void
    {
        $party = Party::factory()->poll()->create();
        [$first, $second, $third] = $party->dateOptions()->get()->all();

        $token = $this->postJson("/api/v1/invitations/{$party->code}/votes", [
            'name' => 'Sarah', 'optionIds' => [$first->id, $second->id],
        ])
            ->assertCreated()
            ->assertJsonPath('invitation.pollRespondents', 1)
            ->assertJsonPath('invitation.dateOptions.0.votes', 1)
            ->assertJsonPath('invitation.dateOptions.0.mine', true)
            ->assertJsonPath('invitation.dateOptions.2.mine', false)
            ->json('guestToken');

        $this->withHeader('X-Guest-Token', $token)
            ->postJson("/api/v1/invitations/{$party->code}/votes", ['name' => 'Sarah', 'optionIds' => [$third->id]])
            ->assertOk()
            ->assertJsonPath('invitation.dateOptions.0.votes', 0)
            ->assertJsonPath('invitation.dateOptions.2.votes', 1);
    }

    public function test_voting_rejects_dates_outside_the_poll_and_parties_with_a_fixed_date(): void
    {
        $poll = Party::factory()->poll()->create();
        $otherOption = Party::factory()->poll()->create()->dateOptions()->first();
        $fixed = Party::factory()->create();

        $this->postJson("/api/v1/invitations/{$poll->code}/votes", ['name' => 'Sarah', 'optionIds' => [$otherOption->id]])
            ->assertJsonValidationErrors('optionIds');
        $this->postJson("/api/v1/invitations/{$fixed->code}/votes", ['name' => 'Sarah', 'optionIds' => []])
            ->assertJsonValidationErrors('optionIds');

        $this->assertSame(0, Guest::count());
    }

    public function test_answer_requires_a_name_and_a_valid_rsvp(): void
    {
        $party = Party::factory()->create();

        $this->postJson("/api/v1/invitations/{$party->code}/response", ['name' => '', 'rsvp' => 'peut-etre'])
            ->assertJsonValidationErrors(['name', 'rsvp']);
    }

    public function test_counts_only_include_answers(): void
    {
        $party = Party::factory()->poll()->create();
        Guest::factory()->for($party)->count(2)->create();
        Guest::factory()->for($party)->rsvp(Rsvp::No)->create();
        Guest::factory()->for($party)->create(['rsvp' => null]);

        $this->getJson("/api/v1/invitations/{$party->code}")
            ->assertJsonPath('counts', ['yes' => 2, 'maybe' => 0, 'no' => 1]);
    }
}
