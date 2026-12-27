<?php

namespace Tests\Feature;

use App\Enums\Rsvp;
use App\Mail\PartyNewsMail;
use App\Models\Guest;
use App\Models\Party;
use App\Support\GuestMail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PlusOneAndEmailTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_guest_comes_with_two_people_and_the_count_includes_them(): void
    {
        $party = Party::factory()->create(['max_plus_ones' => 2]);
        Guest::factory()->for($party)->create();

        $this->postJson("/api/v1/invitations/{$party->link}/response", [
            'name' => 'Awa', 'rsvp' => 'yes', 'plusOnes' => 2, 'plusOneNames' => ['Camille', '  '],
        ])
            ->assertCreated()
            ->assertJsonPath('invitation.maxPlusOnes', 2)
            ->assertJsonPath('invitation.me.plusOnes', 2)
            ->assertJsonPath('invitation.me.plusOneNames', ['Camille'])
            ->assertJsonPath('invitation.counts.yes', 4);
    }

    public function test_the_host_sees_the_companions_of_each_guest(): void
    {
        $party = Party::factory()->create(['max_plus_ones' => 1]);
        Guest::factory()->for($party)->create(['name' => 'Awa', 'plus_ones' => 1, 'plus_one_names' => ['Léo'], 'email' => 'awa@example.com']);
        Sanctum::actingAs($party->host);

        $this->getJson("/api/v1/parties/{$party->id}")
            ->assertOk()
            ->assertJsonPath('maxPlusOnes', 1)
            ->assertJsonPath('counts.yes', 2)
            ->assertJsonPath('guests.0.plusOnes', 1)
            ->assertJsonPath('guests.0.plusOneNames', ['Léo'])
            ->assertJsonMissingPath('guests.0.email');
    }

    public function test_a_guest_cannot_bring_more_people_than_the_host_accepts(): void
    {
        $party = Party::factory()->create(['max_plus_ones' => 1]);

        $this->postJson("/api/v1/invitations/{$party->link}/response", ['name' => 'Awa', 'rsvp' => 'yes', 'plusOnes' => 2])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['plusOnes' => 'Pas plus de 1 personne en plus.']);
    }

    public function test_companions_are_dropped_when_the_guest_no_longer_comes(): void
    {
        $party = Party::factory()->create(['max_plus_ones' => 2]);
        Guest::factory()->for($party)->withToken('secret')->create(['plus_ones' => 2, 'plus_one_names' => ['Léo']]);

        $this->withHeader('X-Guest-Token', 'secret')
            ->postJson("/api/v1/invitations/{$party->link}/response", ['name' => 'Awa', 'rsvp' => 'maybe', 'plusOnes' => 2])
            ->assertOk()
            ->assertJsonPath('invitation.me.plusOnes', 0)
            ->assertJsonPath('invitation.me.plusOneNames', [])
            ->assertJsonPath('invitation.counts.yes', 0);
    }

    public function test_the_host_sets_how_many_people_each_guest_may_bring(): void
    {
        $party = Party::factory()->create();
        Sanctum::actingAs($party->host);

        $this->patchJson("/api/v1/parties/{$party->id}", ['maxPlusOnes' => 3])
            ->assertOk()
            ->assertJsonPath('maxPlusOnes', 3);

        $this->patchJson("/api/v1/parties/{$party->id}", ['maxPlusOnes' => 9])
            ->assertJsonValidationErrors('maxPlusOnes');
    }

    public function test_a_guest_leaves_an_email_and_gets_the_hosts_messages(): void
    {
        Mail::fake();
        $party = Party::factory()->create();

        $this->postJson("/api/v1/invitations/{$party->link}/response", ['name' => 'Awa', 'rsvp' => 'yes', 'email' => ' Awa@Example.com '])
            ->assertCreated()
            ->assertJsonPath('invitation.me.email', 'awa@example.com');
        Guest::factory()->for($party)->rsvp(Rsvp::No)->create(['email' => 'no@example.com']);

        Sanctum::actingAs($party->host);
        $this->postJson("/api/v1/parties/{$party->id}/messages", ['body' => 'Le code de l’immeuble : 4521B'])->assertCreated();

        Mail::assertSent(PartyNewsMail::class, 1);
        Mail::assertSent(PartyNewsMail::class, fn (PartyNewsMail $mail): bool => $mail->hasTo('awa@example.com')
            && $mail->lines === ['Le code de l’immeuble : 4521B']);
    }

    public function test_an_invalid_email_is_refused(): void
    {
        $party = Party::factory()->create();

        $this->postJson("/api/v1/invitations/{$party->link}/response", ['name' => 'Awa', 'rsvp' => 'yes', 'email' => 'pas-un-mail'])
            ->assertJsonValidationErrors(['email' => 'Cette adresse e-mail n’a pas l’air valide.']);
    }

    public function test_guests_are_emailed_when_the_time_changes(): void
    {
        Mail::fake();
        $party = Party::factory()->create(['starts_at' => '2027-01-09 19:00:00']);
        Guest::factory()->for($party)->create(['email' => 'awa@example.com']);
        Sanctum::actingAs($party->host);

        $this->patchJson("/api/v1/parties/{$party->id}", ['startsAt' => '2027-01-09T21:30:00+01:00'])->assertOk();

        Mail::assertSent(PartyNewsMail::class, fn (PartyNewsMail $mail): bool => $mail->headline === 'Changement de programme'
            && $mail->lines === ['Nouvelle date : samedi 9 janvier à 21h30.']);
    }

    public function test_renaming_the_party_sends_no_email(): void
    {
        Mail::fake();
        $party = Party::factory()->create();
        Guest::factory()->for($party)->create(['email' => 'awa@example.com']);
        Sanctum::actingAs($party->host);

        $this->patchJson("/api/v1/parties/{$party->id}", ['title' => 'Crémaillère 2'])->assertOk();

        Mail::assertNothingSent();
    }

    public function test_the_link_in_the_email_unsubscribes_the_guest(): void
    {
        $guest = Guest::factory()->create(['email' => 'awa@example.com']);
        $url = URL::signedRoute('v1.invitations.unsubscribe', ['party' => $guest->party->link, 'guest' => $guest->id]);

        $this->get($url.'x')->assertForbidden();
        $this->get($url)->assertOk()->assertSee('C’est noté', false);

        $this->assertNull($guest->fresh()->email);
    }

    public function test_one_address_receives_at_most_ten_party_emails_a_day(): void
    {
        Mail::fake();
        $party = Party::factory()->create();
        $guest = Guest::factory()->for($party)->create(['email' => 'awa@example.com']);

        for ($i = 0; $i < GuestMail::MAX_PER_DAY + 3; $i++) {
            GuestMail::sendTo($party, $guest, 'Un mot', ['Coucou']);
        }
        $this->app->terminate();

        Mail::assertSentCount(GuestMail::MAX_PER_DAY);

        $this->travel(25)->hours();
        $this->assertFalse(RateLimiter::tooManyAttempts('guest-mail:'.hash('sha256', 'awa@example.com'), GuestMail::MAX_PER_DAY));
    }

    public function test_the_host_cannot_flood_the_guests_with_messages(): void
    {
        $party = Party::factory()->create();
        Sanctum::actingAs($party->host);

        for ($i = 0; $i < 20; $i++) {
            $this->postJson("/api/v1/parties/{$party->id}/messages", ['body' => 'Coucou'])->assertCreated();
        }

        $this->postJson("/api/v1/parties/{$party->id}/messages", ['body' => 'Coucou'])->assertTooManyRequests();
    }
}
