<?php

namespace Tests\Feature;

use App\Enums\Rsvp;
use App\Jobs\SendPushNotification;
use App\Mail\PartyNewsMail;
use App\Models\Guest;
use App\Models\Party;
use App\Models\PushToken;
use App\Models\User;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PartyReminderTest extends TestCase
{
    use RefreshDatabase;

    private User $host;

    private Party $party;

    protected function setUp(): void
    {
        parent::setUp();
        Bus::fake([SendPushNotification::class]);
        Mail::fake();
        // Un vendredi à 18 h, à Paris ; la soirée est samedi à 20 h.
        $this->travelTo(Carbon::parse('2027-01-15 18:00', 'Europe/Paris'));
        $this->host = User::factory()->device()->create(['name' => 'Camille']);
        $this->party = Party::factory()->for($this->host, 'host')->create([
            'title' => 'Crémaillère', 'starts_at' => Carbon::parse('2027-01-16 20:00', 'Europe/Paris')->utc(),
            'place' => 'Chez Camille', 'city' => 'Lyon', 'address' => '12 rue des Lilas',
        ]);
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    private function guest(string $name, ?Rsvp $rsvp, array $attributes = [], bool $account = true): Guest
    {
        $factory = Guest::factory()->for($this->party);

        return ($account ? $factory->for(User::factory()->device()) : $factory)->create(['name' => $name, 'rsvp' => $rsvp, ...$attributes]);
    }

    private function remind(int $parties): void
    {
        $this->artisan('parties:remind')->expectsOutput("{$parties} soirée(s) rappelée(s).")->assertSuccessful();
        $this->app->terminate();
    }

    public function test_guests_with_an_account_are_reminded_the_day_before_only_once(): void
    {
        $tom = $this->guest('Tom', Rsvp::Yes);
        $tom->claims()->make(['quantity' => 1])->item()->associate($this->party->items()->create(['label' => 'Dessert', 'position' => 0]))->save();
        $awa = $this->guest('Awa', Rsvp::Yes);
        $lina = $this->guest('Lina', Rsvp::Maybe);
        $marc = $this->guest('Marc', Rsvp::No);
        PushToken::factory()->for($tom->user)->create();

        $this->remind(1);

        $details = fn (Guest $guest) => $guest->user->notifications()->get()->map(fn ($n) => [$n->data['title'], $n->data['detail'], $n->data['href']])->all();
        $href = "/c/{$this->party->link}";
        $this->assertSame([['C’est demain : Crémaillère', 'Tu ramènes : dessert', $href]], $details($tom));
        $this->assertSame([['C’est demain : Crémaillère', 'Chez Camille, Lyon', $href]], $details($awa));
        $this->assertSame([['C’est demain : Crémaillère', 'Tu viens ? Camille attend ta réponse', $href]], $details($lina));
        $this->assertSame([], $details($marc));
        $this->assertSame(0, $this->host->notifications()->count());
        Bus::assertDispatchedAfterResponseTimes(SendPushNotification::class, 1);

        // Le passage suivant ne renvoie rien.
        $this->travel(1)->hours();
        $this->remind(0);
        $this->assertCount(1, $details($tom));
    }

    public function test_the_email_gives_the_address_only_to_those_who_may_see_it(): void
    {
        $this->party->update(['address_approval' => true]);
        $this->guest('Awa', Rsvp::Yes, ['email' => 'awa@example.com', 'approved_at' => now()], account: false);
        $this->guest('Tom', Rsvp::Yes, ['email' => 'tom@example.com'], account: false);
        $this->guest('Lina', null, ['email' => 'lina@example.com'], account: false);
        $this->guest('Marc', Rsvp::No, ['email' => 'marc@example.com'], account: false);

        $this->remind(1);

        Mail::assertSentCount(3);
        Mail::assertSent(PartyNewsMail::class, fn (PartyNewsMail $mail) => $mail->hasTo('awa@example.com')
            && $mail->headline === 'C’est demain !'
            && $mail->lines === ['Rendez-vous samedi 16 janvier à 20h · Chez Camille, Lyon.', 'Adresse : 12 rue des Lilas.']);
        Mail::assertSent(PartyNewsMail::class, fn (PartyNewsMail $mail) => $mail->hasTo('tom@example.com')
            && $mail->lines === ['Rendez-vous samedi 16 janvier à 20h · Chez Camille, Lyon.']);
        Mail::assertSent(PartyNewsMail::class, fn (PartyNewsMail $mail) => $mail->hasTo('lina@example.com')
            && $mail->lines[1] === 'Camille attend encore ta réponse : dis-lui si tu viens.');
    }

    public function test_only_parties_of_the_next_day_are_reminded(): void
    {
        $at = fn (string $date) => Party::factory()->create(['starts_at' => Carbon::parse($date, 'Europe/Paris')->utc()]);
        $tonight = $at('2027-01-15 21:00');
        $lateNight = $at('2027-01-16 00:30');
        $lastMinute = $at('2027-01-16 23:45');
        $dayAfter = $at('2027-01-17 00:15');
        $poll = Party::factory()->create(['starts_at' => null]);

        $this->remind(3);

        $this->assertNotNull($lateNight->fresh()->reminded_at);
        $this->assertNotNull($lastMinute->fresh()->reminded_at);
        foreach ([$tonight, $dayAfter, $poll] as $party) {
            $this->assertNull($party->fresh()->reminded_at);
        }
    }

    public function test_a_party_moved_to_another_day_is_reminded_again(): void
    {
        $tom = $this->guest('Tom', Rsvp::Yes);
        $this->remind(1);
        Sanctum::actingAs($this->host);

        // Une heure plus tard, le même jour : le changement a déjà été annoncé.
        $this->patchJson("/api/v1/parties/{$this->party->id}", ['startsAt' => Carbon::parse('2027-01-16 21:00', 'Europe/Paris')->toIso8601String()])->assertOk();
        $this->remind(0);

        $this->patchJson("/api/v1/parties/{$this->party->id}", ['startsAt' => Carbon::parse('2027-01-23 20:00', 'Europe/Paris')->toIso8601String()])->assertOk();
        $this->remind(0);
        $this->travel(7)->days();
        $this->remind(1);

        $this->assertSame(2, $tom->user->notifications()->count());
    }

    public function test_the_reminder_runs_in_the_evening(): void
    {
        $event = collect($this->app->make(Schedule::class)->events())->first(fn ($event) => str_contains($event->command, 'parties:remind'));
        $due = function (string $time) use ($event): bool {
            $this->travelTo(Carbon::parse("2027-01-15 {$time}", 'Europe/Paris'));

            return $event->isDue($this->app) && $event->filtersPass($this->app);
        };

        $this->assertFalse($due('16:00'));
        $this->assertTrue($due('17:00'));
        $this->assertTrue($due('20:00'));
        $this->assertFalse($due('21:00'));
    }
}
