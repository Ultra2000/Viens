<?php

namespace Tests\Feature;

use App\Enums\PosterColor;
use App\Enums\Rsvp;
use App\Models\BringClaim;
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

        $this->getJson("/api/v1/invitations/{$party->link}")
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

        $response = $this->postJson("/api/v1/invitations/{$party->link}/response", [
            'name' => 'Awa', 'rsvp' => 'yes', 'bring' => [['itemId' => $item->id, 'quantity' => 1]],
        ]);

        $response->assertCreated()
            ->assertJsonPath('invitation.address', '12 rue des Lilas')
            ->assertJsonPath('invitation.me.rsvp', 'yes')
            ->assertJsonPath('invitation.me.bring', 'glaçons')
            ->assertJsonPath('invitation.items.0.takers.0.name', 'Awa')
            ->assertJsonPath('invitation.items.0.mine', 1)
            ->assertJsonPath('invitation.items.0.complete', true);
        $this->assertSame(48, strlen($response->json('guestToken')));
        $this->assertSame('Ramène : glaçons', $party->guests()->first()->note);
    }

    public function test_the_guest_token_lets_the_guest_change_their_answer_and_frees_their_items(): void
    {
        $party = Party::factory()->create();
        $guest = Guest::factory()->for($party)->withToken('secret-awa')->create(['name' => 'Awa']);
        $item = BringItem::factory()->for($party)->create(['quantity' => 6]);
        BringClaim::factory()->for($item, 'item')->for($guest)->create(['quantity' => 2]);

        $this->withHeader('X-Guest-Token', 'secret-awa')
            ->postJson("/api/v1/invitations/{$party->link}/response", ['name' => 'Awa', 'rsvp' => 'no'])
            ->assertOk()
            ->assertJsonPath('guestToken', null)
            ->assertJsonPath('invitation.me.rsvp', 'no')
            ->assertJsonPath('invitation.items.0.reserved', 0);

        $this->assertSame(1, $party->guests()->count());
        $this->assertSame(0, $item->claims()->count());
    }

    public function test_a_guest_cannot_take_an_item_from_another_party(): void
    {
        $party = Party::factory()->create();
        $otherItem = BringItem::factory()->create();

        $this->postJson("/api/v1/invitations/{$party->link}/response", [
            'name' => 'Awa', 'rsvp' => 'yes', 'bring' => [['itemId' => $otherItem->id, 'quantity' => 1]],
        ])->assertJsonValidationErrors('bring');

        $this->assertSame(0, $otherItem->claims()->count());
        $this->assertSame(0, $party->guests()->count());
    }

    public function test_a_token_from_another_party_is_not_accepted(): void
    {
        $party = Party::factory()->create();
        Guest::factory()->withToken('secret-awa')->create();

        $this->withHeader('X-Guest-Token', 'secret-awa')
            ->getJson("/api/v1/invitations/{$party->link}")
            ->assertJsonPath('me', null)
            ->assertJsonPath('address', null);
    }

    public function test_a_signed_in_user_who_answers_finds_the_party_in_their_list(): void
    {
        $party = Party::factory()->create();
        $me = User::factory()->device()->create();
        Sanctum::actingAs($me);

        $this->postJson("/api/v1/invitations/{$party->link}/response", ['name' => 'Fréjus', 'rsvp' => 'maybe'])
            ->assertCreated();

        $this->getJson('/api/v1/parties')->assertJsonPath('0.id', $party->id);
    }

    public function test_host_opening_their_own_link_is_flagged(): void
    {
        $host = User::factory()->device()->create();
        $party = Party::factory()->for($host, 'host')->create();
        Sanctum::actingAs($host);

        $this->getJson("/api/v1/invitations/{$party->link}")->assertJsonPath('isHost', true);
    }

    public function test_voting_records_the_dates_and_can_be_changed(): void
    {
        $party = Party::factory()->poll()->create();
        [$first, $second, $third] = $party->dateOptions()->get()->all();

        $token = $this->postJson("/api/v1/invitations/{$party->link}/votes", [
            'name' => 'Sarah', 'optionIds' => [$first->id, $second->id],
        ])
            ->assertCreated()
            ->assertJsonPath('invitation.pollRespondents', 1)
            ->assertJsonPath('invitation.dateOptions.0.votes', 1)
            ->assertJsonPath('invitation.dateOptions.0.mine', true)
            ->assertJsonPath('invitation.dateOptions.2.mine', false)
            ->json('guestToken');

        $this->withHeader('X-Guest-Token', $token)
            ->postJson("/api/v1/invitations/{$party->link}/votes", ['name' => 'Sarah', 'optionIds' => [$third->id]])
            ->assertOk()
            ->assertJsonPath('invitation.dateOptions.0.votes', 0)
            ->assertJsonPath('invitation.dateOptions.2.votes', 1);
    }

    public function test_a_guest_can_say_that_no_date_suits_them(): void
    {
        $host = User::factory()->device()->create();
        $party = Party::factory()->poll()->for($host, 'host')->create();

        $this->postJson("/api/v1/invitations/{$party->link}/votes", ['name' => 'Sarah', 'optionIds' => []])
            ->assertCreated()
            ->assertJsonPath('invitation.pollRespondents', 1)
            ->assertJsonPath('invitation.me.name', 'Sarah')
            ->assertJsonPath('invitation.dateOptions.0.votes', 0);

        Sanctum::actingAs($host);
        $this->getJson("/api/v1/parties/{$party->id}")
            ->assertJsonPath('pollRespondents', 1)
            ->assertJsonPath('guests.0.dateVotes', 0);
        $this->assertSame('Aucune date ne va à Sarah', $host->notifications()->first()->data['title']);
    }

    public function test_voting_rejects_dates_outside_the_poll_and_parties_with_a_fixed_date(): void
    {
        $poll = Party::factory()->poll()->create();
        $otherOption = Party::factory()->poll()->create()->dateOptions()->first();
        $fixed = Party::factory()->create();

        $this->postJson("/api/v1/invitations/{$poll->link}/votes", ['name' => 'Sarah', 'optionIds' => [$otherOption->id]])
            ->assertJsonValidationErrors('optionIds');
        $this->postJson("/api/v1/invitations/{$fixed->link}/votes", ['name' => 'Sarah', 'optionIds' => []])
            ->assertJsonValidationErrors('optionIds');

        $this->assertSame(0, Guest::count());
    }

    public function test_answer_requires_a_name_and_a_valid_rsvp(): void
    {
        $party = Party::factory()->create();

        $this->postJson("/api/v1/invitations/{$party->link}/response", ['name' => '', 'rsvp' => 'peut-etre'])
            ->assertJsonValidationErrors(['name', 'rsvp']);
    }

    public function test_counts_only_include_answers(): void
    {
        $party = Party::factory()->poll()->create();
        Guest::factory()->for($party)->count(2)->create();
        Guest::factory()->for($party)->rsvp(Rsvp::No)->create();
        Guest::factory()->for($party)->create(['rsvp' => null]);

        $this->getJson("/api/v1/invitations/{$party->link}")
            ->assertJsonPath('counts', ['yes' => 2, 'maybe' => 0, 'no' => 1]);
    }

    public function test_the_link_shows_initials_but_no_guest_name(): void
    {
        $party = Party::factory()->create();
        Guest::factory()->for($party)->rsvp(Rsvp::Yes)->create(['name' => 'Bo', 'color' => PosterColor::Lime]);
        Guest::factory()->for($party)->rsvp(Rsvp::Yes)->create(['name' => 'Anne Lise', 'color' => PosterColor::Pink]);
        Guest::factory()->for($party)->rsvp(Rsvp::Maybe)->create(['name' => 'Zoé']);

        $this->getJson("/api/v1/invitations/{$party->link}")
            ->assertJsonPath('coming', [['initials' => 'B', 'color' => 'lime'], ['initials' => 'AL', 'color' => 'pink']])
            ->assertDontSee('Anne')
            ->assertDontSee('"Bo"', false);
    }

    public function test_nobody_answers_once_the_party_is_over(): void
    {
        $party = Party::factory()->create(['starts_at' => now()->subHours(7)]);

        $this->postJson("/api/v1/invitations/{$party->link}/response", ['name' => 'Sarah', 'rsvp' => 'yes'])
            ->assertJsonValidationErrors(['rsvp' => 'Cette soirée est passée : plus besoin de répondre.']);
        $this->assertSame(0, $party->guests()->count());
    }

    public function test_answers_are_still_taken_while_the_party_is_on(): void
    {
        $party = Party::factory()->create(['starts_at' => now()->subHours(2)]);

        $this->postJson("/api/v1/invitations/{$party->link}/response", ['name' => 'Sarah', 'rsvp' => 'yes'])->assertCreated();
    }

    public function test_the_same_answer_sent_again_after_a_lost_connection_does_not_count_twice(): void
    {
        $party = Party::factory()->create();
        $token = str_repeat('aB3d', 16);
        $answer = fn () => $this->withHeader('X-Guest-Token', $token)
            ->postJson("/api/v1/invitations/{$party->link}/response", ['name' => 'Awa', 'rsvp' => 'yes']);

        $answer()->assertCreated()->assertJsonPath('guestToken', $token);
        $answer()->assertOk()->assertJsonPath('guestToken', null)->assertJsonPath('invitation.counts.yes', 1);

        $this->assertSame(1, $party->guests()->count());
    }

    public function test_a_weak_or_already_used_token_is_replaced(): void
    {
        $party = Party::factory()->create();
        $taken = str_repeat('aB3d', 16);
        Guest::factory()->withToken($taken)->create();

        foreach (['court', $taken] as $token) {
            $given = $this->withHeader('X-Guest-Token', $token)
                ->postJson("/api/v1/invitations/{$party->link}/response", ['name' => 'Awa', 'rsvp' => 'yes'])
                ->assertCreated()
                ->json('guestToken');

            $this->assertNotSame($token, $given);
            $this->assertSame(48, strlen($given));
        }
    }

    public function test_guests_on_the_same_wifi_do_not_block_each_other(): void
    {
        $party = Party::factory()->create();
        Guest::factory()->for($party)->withToken('awa')->create();
        Guest::factory()->for($party)->withToken('tom')->create();
        $url = "/api/v1/invitations/{$party->link}/chat";

        for ($i = 0; $i < 60; $i++) {
            $this->getJson($url, ['X-Guest-Token' => 'awa'])->assertOk();
        }

        $this->getJson($url, ['X-Guest-Token' => 'awa'])->assertTooManyRequests();
        $this->getJson($url, ['X-Guest-Token' => 'tom'])->assertOk();
    }
}
