<?php

namespace Tests\Feature;

use App\Models\Party;
use App\Models\PartyMessage;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PartyMessageTest extends TestCase
{
    use RefreshDatabase;

    public function test_host_sends_a_message_that_guests_see_on_the_invitation(): void
    {
        $host = User::factory()->device()->create();
        $party = Party::factory()->for($host, 'host')->create();
        Sanctum::actingAs($host);

        $this->postJson("/api/v1/parties/{$party->id}/messages", ['body' => '  On commence à 21h !  '])
            ->assertCreated()
            ->assertJsonPath('messages.0.body', 'On commence à 21h !');

        $this->app['auth']->forgetGuards();

        $this->getJson("/api/v1/invitations/{$party->code}")
            ->assertOk()
            ->assertJsonCount(1, 'messages')
            ->assertJsonPath('messages.0.body', 'On commence à 21h !');
    }

    public function test_only_the_latest_messages_are_returned_newest_first(): void
    {
        $party = Party::factory()->create();
        foreach (range(1, PartyMessage::SHOWN + 2) as $i) {
            PartyMessage::factory()->for($party)->create(['body' => "Message {$i}", 'created_at' => now()->addMinutes($i)]);
        }

        $this->getJson("/api/v1/invitations/{$party->code}")
            ->assertJsonCount(PartyMessage::SHOWN, 'messages')
            ->assertJsonPath('messages.0.body', 'Message '.(PartyMessage::SHOWN + 2));
    }

    public function test_message_must_not_be_empty_or_too_long(): void
    {
        $host = User::factory()->device()->create();
        $party = Party::factory()->for($host, 'host')->create();
        Sanctum::actingAs($host);

        $this->postJson("/api/v1/parties/{$party->id}/messages", ['body' => '   '])
            ->assertJsonValidationErrors(['body' => 'Écris ton message']);
        $this->postJson("/api/v1/parties/{$party->id}/messages", ['body' => str_repeat('a', 501)])
            ->assertJsonValidationErrors('body');
    }

    public function test_other_users_cannot_send_or_delete_messages(): void
    {
        $party = Party::factory()->create();
        $message = PartyMessage::factory()->for($party)->create();
        Sanctum::actingAs(User::factory()->device()->create());

        $this->postJson("/api/v1/parties/{$party->id}/messages", ['body' => 'Coucou'])->assertForbidden();
        $this->deleteJson("/api/v1/parties/{$party->id}/messages/{$message->id}")->assertForbidden();
        $this->assertModelExists($message);
    }

    public function test_host_deletes_a_message_of_their_own_party_only(): void
    {
        $host = User::factory()->device()->create();
        $party = Party::factory()->for($host, 'host')->create();
        $mine = PartyMessage::factory()->for($party)->create();
        $otherParty = Party::factory()->for($host, 'host')->create();
        $elsewhere = PartyMessage::factory()->for($otherParty)->create();
        Sanctum::actingAs($host);

        $this->deleteJson("/api/v1/parties/{$party->id}/messages/{$elsewhere->id}")->assertNotFound();

        $this->deleteJson("/api/v1/parties/{$party->id}/messages/{$mine->id}")
            ->assertOk()
            ->assertJsonCount(0, 'messages');
        $this->assertModelMissing($mine);
        $this->assertModelExists($elsewhere);
    }

    public function test_deleting_a_party_deletes_its_messages(): void
    {
        $host = User::factory()->device()->create();
        $party = Party::factory()->for($host, 'host')->create();
        $message = PartyMessage::factory()->for($party)->create();
        Sanctum::actingAs($host);

        $this->deleteJson("/api/v1/parties/{$party->id}")->assertNoContent();

        $this->assertModelMissing($message);
    }
}
