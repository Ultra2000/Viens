<?php

namespace Tests\Feature;

use App\Enums\Rsvp;
use App\Jobs\SendPushNotification;
use App\Mail\PartyCancelledMail;
use App\Mail\ReportMail;
use App\Models\BringItem;
use App\Models\ChatMessage;
use App\Models\Guest;
use App\Models\Party;
use App\Models\PartyPhoto;
use App\Models\PushToken;
use App\Models\Report;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Retirer, bloquer, signaler, masquer ; prévenir d'une annulation. */
class ModerationTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_host_removes_a_guest_and_frees_what_they_bring(): void
    {
        $party = Party::factory()->create();
        $tom = Guest::factory()->for($party)->withToken('tom')->create(['name' => 'Tom']);
        $awa = Guest::factory()->for($party)->create(['name' => 'Awa']);
        $chips = BringItem::factory()->for($party)->create(['label' => 'Chips', 'quantity' => 2]);
        $chips->claims()->create(['guest_id' => $tom->id, 'quantity' => 2]);
        // Tom l'a proposé, Awa en ramène aussi : ça reste.
        $cake = BringItem::factory()->for($party)->create(['label' => 'Gâteau', 'quantity' => 3]);
        $cake->addedBy()->associate($tom)->save();
        $cake->claims()->createMany([['guest_id' => $tom->id, 'quantity' => 2], ['guest_id' => $awa->id, 'quantity' => 1]]);
        ChatMessage::factory()->by($tom)->create(['kind' => ChatMessage::EVENT, 'body' => 'Tom vient']);
        $said = ChatMessage::factory()->by($tom)->create();
        Sanctum::actingAs($party->host);

        $this->deleteJson("/api/v1/parties/{$party->id}/guests/{$tom->id}")
            ->assertOk()
            ->assertJsonCount(1, 'guests')
            ->assertJsonPath('counts.yes', 1)
            ->assertJsonPath('blocked', []);

        $this->assertSame(0, $chips->claims()->count());
        $this->assertNull($cake->fresh()->added_by_guest_id);
        $this->assertSame(1, $cake->fresh()->quantity);
        $this->assertSame([$said->id], $party->chatMessages()->pluck('id')->all());
    }

    public function test_a_removed_guest_can_answer_again_but_a_blocked_one_cannot(): void
    {
        Storage::fake(PartyPhoto::DISK);
        $party = Party::factory()->create(['starts_at' => now()->subHour()]);
        $user = User::factory()->device()->create();
        $tom = Guest::factory()->for($party)->for($user)->withToken('tom')->create(['name' => 'Tom']);
        ChatMessage::factory()->by($tom)->create();
        Storage::disk(PartyPhoto::DISK)->put('photos/tom.jpg', 'x');
        PartyPhoto::factory()->for($party)->create(['guest_id' => $tom->id, 'path' => 'photos/tom.jpg']);
        $url = "/api/v1/invitations/{$party->link}";
        $host = $party->host->createToken('app')->plainTextToken;

        $this->withToken($host)->deleteJson("/api/v1/parties/{$party->id}/guests/{$tom->id}?block=1")
            ->assertOk()
            ->assertJsonPath('blocked.0.name', 'Tom')
            ->assertJsonPath('photos.count', 0);
        $this->assertSame(0, $party->chatMessages()->count());
        Storage::disk(PartyPhoto::DISK)->assertMissing('photos/tom.jpg');

        // Par son appareil, puis par son compte.
        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
        foreach (['', '/chat', '/photos'] as $page) {
            $this->getJson($url.$page, ['X-Guest-Token' => 'tom'])->assertForbidden()->assertJsonPath('message', 'Tu n’as plus accès à cette soirée.');
        }
        $this->postJson("{$url}/response", ['name' => 'Tom 2', 'rsvp' => 'yes'], ['X-Guest-Token' => 'tom'])->assertForbidden();
        Sanctum::actingAs($user);
        $this->getJson($url)->assertForbidden();

        Sanctum::actingAs($party->host);
        $this->getJson($url)->assertOk();
        $this->deleteJson("/api/v1/parties/{$party->id}/blocks/{$party->blocks()->sole()->id}")->assertOk()->assertJsonPath('blocked', []);
        Sanctum::actingAs($user);
        $this->postJson("{$url}/response", ['name' => 'Tom', 'rsvp' => 'yes'], ['X-Guest-Token' => 'tom'])->assertCreated();
    }

    public function test_only_the_host_removes_guests_and_cannot_block_themselves(): void
    {
        $party = Party::factory()->create();
        $guest = Guest::factory()->for($party)->create();
        $own = Guest::factory()->for($party)->for($party->host)->create();

        Sanctum::actingAs(User::factory()->create());
        $this->deleteJson("/api/v1/parties/{$party->id}/guests/{$guest->id}")->assertForbidden();

        Sanctum::actingAs($party->host);
        $this->deleteJson("/api/v1/parties/{$party->id}/guests/".Guest::factory()->create()->id)->assertNotFound();
        $this->deleteJson("/api/v1/parties/{$party->id}/guests/{$own->id}?block=1")->assertOk()->assertJsonPath('blocked', []);
    }

    public function test_a_reported_message_warns_the_host_and_the_editor_and_disappears_for_the_reporter(): void
    {
        Mail::fake();
        config(['app.legal.contact' => 'contact@example.com']);
        $party = Party::factory()->create();
        $tom = Guest::factory()->for($party)->create(['name' => 'Tom']);
        Guest::factory()->for($party)->withToken('awa')->create(['name' => 'Awa']);
        Guest::factory()->for($party)->withToken('lina')->create();
        $message = ChatMessage::factory()->by($tom)->create(['body' => 'Une insulte']);
        $report = ['type' => 'message', 'id' => (string) $message->id, 'reason' => 'abuse'];
        $url = "/api/v1/invitations/{$party->link}";

        $this->postJson("{$url}/reports", $report)->assertForbidden();
        $this->postJson("{$url}/reports", $report, ['X-Guest-Token' => 'awa'])->assertNoContent();
        Mail::assertSentCount(1);
        $this->postJson("{$url}/reports", $report, ['X-Guest-Token' => 'awa'])->assertNoContent();

        $this->assertSame('Une insulte', Report::sole()->excerpt);
        $line = $party->host->notifications()->sole()->data;
        $this->assertSame('Un message de Tom a été signalé', $line['title']);
        $this->assertStringNotContainsString('Awa', json_encode($line));
        Mail::assertSent(ReportMail::class, function (ReportMail $mail): bool {
            $mail->assertSeeInHtml('Une insulte');

            return $mail->hasTo('contact@example.com');
        });
        $this->getJson("{$url}/chat", ['X-Guest-Token' => 'awa'])->assertJsonCount(0, 'messages');
        $this->getJson("{$url}/chat", ['X-Guest-Token' => 'lina'])->assertJsonCount(1, 'messages');
    }

    public function test_a_photo_can_be_reported_with_only_the_link_but_not_ones_own(): void
    {
        $party = Party::factory()->create(['starts_at' => now()->subDay()]);
        $tom = Guest::factory()->for($party)->withToken('tom')->create(['name' => 'Tom']);
        $photo = PartyPhoto::factory()->for($party)->create(['guest_id' => $tom->id, 'author_name' => 'Tom']);
        $report = ['type' => 'photo', 'id' => $photo->id, 'reason' => 'consent'];
        $url = "/api/v1/invitations/{$party->link}/reports";

        $this->postJson($url, $report)->assertNoContent();
        $this->postJson($url, $report, ['X-Guest-Token' => 'tom'])->assertJsonValidationErrors('id');
        $this->postJson($url, [...$report, 'reason' => 'nul'])->assertJsonValidationErrors('reason');
        $this->postJson($url, [...$report, 'id' => PartyPhoto::factory()->create()->id])->assertNotFound();

        $this->assertSame('Une photo de Tom a été signalée', $party->host->notifications()->sole()->data['title']);
    }

    public function test_a_guest_hides_someone_and_shows_them_again(): void
    {
        Bus::fake([SendPushNotification::class]);
        $party = Party::factory()->create(['starts_at' => now()->subDay()]);
        $tom = Guest::factory()->for($party)->withToken('tom')->create(['name' => 'Tom']);
        $awa = Guest::factory()->for($party)->withToken('awa')->for(User::factory()->device())->create(['name' => 'Awa']);
        PushToken::factory()->create(['user_id' => $awa->user_id]);
        $message = ChatMessage::factory()->by($tom)->create();
        ChatMessage::factory()->for($party)->create(['by_host' => true]);
        PartyPhoto::factory()->for($party)->create(['guest_id' => $tom->id]);
        PartyPhoto::factory()->for($party)->create();
        $url = "/api/v1/invitations/{$party->link}";
        $as = fn (string $token): array => ['X-Guest-Token' => $token];

        $this->getJson("{$url}/chat", $as('awa'))->assertJsonPath('messages.0.canHide', true)->assertJsonPath('messages.1.canHide', false);
        $this->postJson("{$url}/mutes", ['type' => 'message', 'id' => (string) $message->id], $as('awa'))->assertNoContent();

        $mute = $this->getJson("{$url}/chat", $as('awa'))
            ->assertJsonCount(1, 'messages')
            ->assertJsonPath('muted.0.name', 'Tom')
            ->json('muted.0.id');
        $this->getJson("{$url}/photos", $as('awa'))->assertJsonCount(1, 'photos');
        $this->getJson("{$url}/chat", $as('tom'))->assertJsonCount(2, 'messages')->assertJsonPath('muted', []);

        $this->postJson("{$url}/chat", ['body' => 'Coucou'], $as('tom'))->assertCreated();
        Bus::assertNotDispatchedAfterResponse(SendPushNotification::class);

        $this->deleteJson("{$url}/mutes/{$mute}", [], $as('tom'))->assertNotFound();
        $this->deleteJson("{$url}/mutes/{$mute}", [], $as('awa'))->assertNoContent();
        $this->getJson("{$url}/chat", $as('awa'))->assertJsonCount(3, 'messages');
    }

    public function test_cancelling_a_party_warns_those_who_were_coming(): void
    {
        Mail::fake();
        $party = Party::factory()->create(['title' => 'Crémaillère', 'starts_at' => now()->addWeek()]);
        $lina = Guest::factory()->for($party)->for(User::factory()->device())->create(['name' => 'Lina']);
        Guest::factory()->for($party)->create(['name' => 'Awa', 'email' => 'awa@example.com']);
        Guest::factory()->for($party)->rsvp(Rsvp::Maybe)->create(['name' => 'Tom']);
        Guest::factory()->for($party)->rsvp(Rsvp::No)->create(['name' => 'Yanis', 'email' => 'yanis@example.com']);
        Sanctum::actingAs($party->host);

        $this->deleteJson("/api/v1/parties/{$party->id}")->assertOk()->assertExactJson(['told' => 2, 'toTell' => ['Tom']]);

        $line = $lina->user->notifications()->sole()->data;
        $this->assertSame('« Crémaillère » est annulée', $line['title']);
        $this->assertSame('/', $line['href']);
        Mail::assertSentCount(1);
        Mail::assertSent(PartyCancelledMail::class, function (PartyCancelledMail $mail) use ($party): bool {
            $mail->assertSeeInHtml($party->host->name.' a annulé');

            return $mail->hasTo('awa@example.com');
        });
    }

    public function test_deleting_a_past_party_warns_nobody_and_deleting_the_account_warns_for_coming_ones(): void
    {
        Mail::fake();
        $host = User::factory()->create();
        $past = Party::factory()->for($host, 'host')->create(['starts_at' => now()->subWeek()]);
        Guest::factory()->for($past)->create(['email' => 'awa@example.com']);
        $next = Party::factory()->for($host, 'host')->create(['starts_at' => now()->addWeek()]);
        Guest::factory()->for($next)->create(['email' => 'tom@example.com']);
        $token = $host->createToken('app')->plainTextToken;

        $this->withToken($token)->deleteJson("/api/v1/parties/{$past->id}")->assertExactJson(['told' => 0, 'toTell' => []]);
        Mail::assertNothingSent();

        $this->withToken($token)->deleteJson('/api/v1/me')->assertNoContent();
        Mail::assertSent(PartyCancelledMail::class, fn (PartyCancelledMail $mail): bool => $mail->hasTo('tom@example.com'));
        Mail::assertSentCount(1);
    }
}
