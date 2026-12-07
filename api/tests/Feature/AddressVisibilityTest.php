<?php

namespace Tests\Feature;

use App\Enums\Rsvp;
use App\Mail\PartyNewsMail;
use App\Models\Guest;
use App\Models\Party;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AddressVisibilityTest extends TestCase
{
    use RefreshDatabase;

    public function test_answering_no_does_not_reveal_the_address_nor_the_kitty(): void
    {
        $party = Party::factory()->create(['address' => '12 rue des Lilas', 'kitty_url' => 'https://lydia.example/abc']);

        $this->postJson("/api/v1/invitations/{$party->code}/response", ['name' => 'Awa', 'rsvp' => 'no'])
            ->assertCreated()
            ->assertJsonPath('invitation.address', null)
            ->assertJsonPath('invitation.kittyUrl', null)
            ->assertJsonPath('invitation.addressPending', false);
    }

    public function test_answering_maybe_reveals_the_address(): void
    {
        $party = Party::factory()->create(['address' => '12 rue des Lilas']);

        $this->postJson("/api/v1/invitations/{$party->code}/response", ['name' => 'Awa', 'rsvp' => 'maybe'])
            ->assertCreated()
            ->assertJsonPath('invitation.address', '12 rue des Lilas');
    }

    public function test_with_approval_the_address_waits_for_the_host(): void
    {
        Mail::fake();
        $party = Party::factory()->create(['address' => '12 rue des Lilas', 'address_approval' => true]);

        $response = $this->postJson("/api/v1/invitations/{$party->code}/response", ['name' => 'Awa', 'rsvp' => 'yes', 'email' => 'awa@example.com'])
            ->assertCreated()
            ->assertJsonPath('invitation.address', null)
            ->assertJsonPath('invitation.addressPending', true);
        $token = $response->json('guestToken');
        $guest = $party->guests()->sole();

        Sanctum::actingAs($party->host);
        $this->postJson("/api/v1/parties/{$party->id}/guests/{$guest->id}/approval")
            ->assertOk()
            ->assertJsonPath('guests.0.approved', true);

        Mail::assertSent(PartyNewsMail::class, fn (PartyNewsMail $mail): bool => $mail->hasTo('awa@example.com')
            && $mail->lines === ['Adresse : 12 rue des Lilas.']);

        $this->flushHeaders()->withHeader('X-Guest-Token', $token)
            ->getJson("/api/v1/invitations/{$party->code}")
            ->assertJsonPath('address', '12 rue des Lilas')
            ->assertJsonPath('addressPending', false);
    }

    public function test_the_host_can_take_back_an_approval(): void
    {
        $party = Party::factory()->create(['address_approval' => true]);
        $guest = Guest::factory()->for($party)->create(['approved_at' => now()]);
        Sanctum::actingAs($party->host);

        $this->deleteJson("/api/v1/parties/{$party->id}/guests/{$guest->id}/approval")
            ->assertOk()
            ->assertJsonPath('guests.0.approved', false);
        $this->assertNull($guest->fresh()->approved_at);
    }

    public function test_only_the_host_approves_and_only_their_own_guests(): void
    {
        $party = Party::factory()->create(['address_approval' => true]);
        $guest = Guest::factory()->for($party)->create();
        $other = Guest::factory()->create();

        Sanctum::actingAs(User::factory()->create());
        $this->postJson("/api/v1/parties/{$party->id}/guests/{$guest->id}/approval")->assertForbidden();

        Sanctum::actingAs($party->host);
        $this->postJson("/api/v1/parties/{$party->id}/guests/{$other->id}/approval")->assertNotFound();
        $this->assertNull($guest->fresh()->approved_at);
    }

    public function test_a_signed_in_guest_who_said_no_does_not_see_the_address_in_their_list(): void
    {
        $user = User::factory()->create();
        $party = Party::factory()->create(['address' => '12 rue des Lilas']);
        Guest::factory()->for($party)->for($user)->rsvp(Rsvp::No)->create();
        Sanctum::actingAs($user);

        $this->getJson('/api/v1/parties')
            ->assertOk()
            ->assertJsonPath('0.address', null);
    }

    public function test_a_new_address_is_only_emailed_to_guests_who_may_see_it(): void
    {
        Mail::fake();
        $party = Party::factory()->create(['address_approval' => true, 'starts_at' => '2027-01-09 19:00:00']);
        Guest::factory()->for($party)->create(['email' => 'ok@example.com', 'approved_at' => now()]);
        Guest::factory()->for($party)->create(['email' => 'attente@example.com']);
        Guest::factory()->for($party)->rsvp(Rsvp::Maybe)->create(['email' => 'peut-etre@example.com']);
        Sanctum::actingAs($party->host);

        $this->patchJson("/api/v1/parties/{$party->id}", ['address' => '3 place du Marché'])->assertOk();

        Mail::assertSent(PartyNewsMail::class, 1);
        Mail::assertSent(PartyNewsMail::class, fn (PartyNewsMail $mail): bool => $mail->hasTo('ok@example.com')
            && $mail->lines === ['Adresse : 3 place du Marché.']);
    }

    public function test_with_a_new_time_the_others_get_the_time_without_the_address(): void
    {
        Mail::fake();
        $party = Party::factory()->create(['address_approval' => true, 'starts_at' => '2027-01-09 19:00:00']);
        Guest::factory()->for($party)->create(['email' => 'ok@example.com', 'approved_at' => now()]);
        Guest::factory()->for($party)->create(['email' => 'attente@example.com']);
        Sanctum::actingAs($party->host);

        $this->patchJson("/api/v1/parties/{$party->id}", ['address' => '4 place du Marché', 'startsAt' => '2027-01-09T21:00:00+01:00'])->assertOk();

        Mail::assertSent(PartyNewsMail::class, 2);
        Mail::assertSent(PartyNewsMail::class, fn (PartyNewsMail $mail): bool => $mail->hasTo('ok@example.com')
            && $mail->lines === ['Nouvelle date : samedi 9 janvier à 21h.', 'Adresse : 4 place du Marché.']);
        Mail::assertSent(PartyNewsMail::class, fn (PartyNewsMail $mail): bool => $mail->hasTo('attente@example.com')
            && $mail->lines === ['Nouvelle date : samedi 9 janvier à 21h.']);
    }

    public function test_the_host_turns_approval_on(): void
    {
        $party = Party::factory()->create();
        Sanctum::actingAs($party->host);

        $this->patchJson("/api/v1/parties/{$party->id}", ['addressApproval' => true])
            ->assertOk()
            ->assertJsonPath('addressApproval', true);
    }
}
