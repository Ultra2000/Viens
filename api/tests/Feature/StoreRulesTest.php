<?php

namespace Tests\Feature;

use App\Mail\AccountDeletionMail;
use App\Mail\PartyCancelledMail;
use App\Mail\ReportMail;
use App\Models\ChatMessage;
use App\Models\Guest;
use App\Models\MagicLink;
use App\Models\Party;
use App\Models\PartyPhoto;
use App\Models\Report;
use App\Models\User;
use App\Models\Wishlist;
use App\Rules\Respectful;
use App\Support\ReportDesk;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** Ce que demandent l'App Store et Google Play : conditions, filtre, traitement des signalements, suppression sur le web. */
class StoreRulesTest extends TestCase
{
    use RefreshDatabase;

    public function test_writing_requires_the_terms_once(): void
    {
        $party = Party::factory()->create(['starts_at' => now()->subHour()]);
        $tom = Guest::factory()->for($party)->withToken('tom')->create();
        $url = "/api/v1/invitations/{$party->link}";
        $as = ['X-Guest-Token' => 'tom', 'X-Terms-Accepted' => ''];

        $this->postJson("{$url}/chat", ['body' => 'Coucou'], $as)->assertForbidden()->assertJsonPath('message', 'Accepte d’abord les conditions d’utilisation.');
        $this->postJson("{$url}/photos", [], $as)->assertForbidden();
        $this->getJson("{$url}/chat", $as)->assertOk();

        $this->postJson("{$url}/chat", ['body' => 'Coucou'], [...$as, 'X-Terms-Accepted' => '1'])->assertCreated();
        $this->assertNotNull($tom->fresh()->terms_accepted_at);
        $this->postJson("{$url}/chat", ['body' => 'Encore moi'], $as)->assertCreated();
    }

    #[DataProvider('texts')]
    public function test_the_filter_refuses_hate_and_lets_friends_joke(string $text, bool $allowed): void
    {
        $this->assertSame($allowed, Respectful::allows($text), $text);
    }

    /**
     * @return list<array{string, bool}>
     */
    public static function texts(): array
    {
        return [
            ['Espèce de salope', false],
            ['SALOPES !!!', false],
            ['s4l0pe', false],
            ['p.u.t.e', false],
            ['puuuuute', false],
            ['Fils de pute', false],
            ['sale arabe', false],
            ['Mort aux juifs', false],
            ['suicide-toi', false],
            ['Va crever.', false],
            ['e n c u l é', false],
            ["pu\u{200B}te", false],
            ['Putain c’est génial, merde alors', true],
            ['Madame Van de Putte', true],
            ['Une dispute, un député, la réputation', true],
            ['Soirée NTM et IAM', true],
            ['Enceinte à 30 € fdp in', true],
            ['Un bâtard et deux baguettes', true],
            ['Mort aux vaches', true],
            ['Le Niger et le Nigeria', true],
            ['Une salopette rouge', true],
            ['J’arrive en retard, espèce d’idiot', true],
            ['12 rue des Lilas, code 4821, 3e étage', true],
            ['🎉🎉🎉', true],
        ];
    }

    public function test_the_filter_covers_what_others_read(): void
    {
        $party = Party::factory()->create();
        Guest::factory()->for($party)->withToken('tom')->create();
        $url = "/api/v1/invitations/{$party->link}";

        $this->postJson("{$url}/chat", ['body' => 'sale pute'], ['X-Guest-Token' => 'tom'])
            ->assertJsonValidationErrors(['body' => 'Ce texte contient des mots interdits sur Kichill. Reformule-le.']);
        $this->postJson("{$url}/chat", ['poll' => ['question' => 'Qui ?', 'options' => ['Tom', 'Cette salope']]], ['X-Guest-Token' => 'tom'])->assertJsonValidationErrors('poll.options.1');
        $this->postJson("{$url}/response", ['name' => 'Salope', 'rsvp' => 'yes'])->assertJsonValidationErrors('name');
        $this->postJson('/api/v1/auth/device', ['name' => 'Salope'])->assertJsonValidationErrors('name');
        Sanctum::actingAs($party->host);
        $this->patchJson("/api/v1/parties/{$party->id}", ['title' => 'Sale pute'])->assertJsonValidationErrors('title');
        $this->postJson('/api/v1/wishlists', ['title' => 'Sale pute'])->assertJsonValidationErrors('title');
    }

    public function test_a_party_can_be_reported_and_its_host_is_not_warned(): void
    {
        Mail::fake();
        config(['app.legal.contact' => 'contact@example.com']);
        $party = Party::factory()->create(['title' => 'Affreuse', 'description' => 'Texte choquant']);
        $url = "/api/v1/invitations/{$party->link}/reports";

        $this->postJson($url, ['type' => 'party', 'reason' => 'shocking'])->assertNoContent();

        $report = Report::sole();
        $this->assertSame("Affreuse\nTexte choquant", $report->excerpt);
        $this->assertSame($party->user_id, $report->author_user_id);
        $this->assertSame(0, $party->host->notifications()->count());
        Mail::assertSent(ReportMail::class, function (ReportMail $mail): bool {
            $mail->assertSeeInHtml('a été signalée')->assertSeeInHtml('/moderation/');

            return true;
        });

        Sanctum::actingAs($party->host);
        $this->postJson($url, ['type' => 'party', 'reason' => 'shocking'])->assertJsonValidationErrors('id');
    }

    public function test_the_report_pages_need_a_signed_link_and_reading_changes_nothing(): void
    {
        $report = $this->reportMessage();

        $this->get('/moderation')->assertForbidden();
        $this->get("/moderation/{$report->id}")->assertForbidden();
        $this->get('/moderation/999')->assertForbidden();
        $this->post("/moderation/{$report->id}", ['decision' => 'removed'])->assertForbidden();

        $this->get(ReportDesk::listLink())->assertOk()->assertSee('Un message de Tom');
        $this->get(ReportDesk::link($report))->assertOk()->assertSee('Une insulte')->assertHeader('Referrer-Policy', 'no-referrer');
        // Le lien de lecture ne sert pas à agir sur un autre signalement.
        $this->get(str_replace("/moderation/{$report->id}", '/moderation/999', ReportDesk::link($report)))->assertForbidden();
        $this->assertNull($report->fresh()->handled_at);
        $this->assertSame(1, ChatMessage::count());
    }

    public function test_keeping_or_removing_a_reported_content(): void
    {
        $kept = $this->reportMessage();
        $this->decide($kept, 'kept');
        $this->assertSame(1, ChatMessage::count());
        $this->assertSame('kept', $kept->fresh()->decision);
        $this->post($this->action($kept), ['decision' => 'removed'])->assertConflict();

        $removed = $this->reportMessage();
        $this->decide($removed, 'removed');
        $this->assertSame(1, ChatMessage::count());
        $this->get(ReportDesk::link($removed))->assertOk()->assertSee('contenu retiré');
    }

    public function test_excluding_a_guest_closes_their_account_and_can_be_undone(): void
    {
        $user = User::factory()->create(['email' => 'tom@example.com']);
        $token = $user->createToken('app')->plainTextToken;
        $list = Wishlist::factory()->for($user, 'owner')->create();
        $other = Party::factory()->create();
        Guest::factory()->for($other)->for($user)->withToken('ailleurs')->create();
        $report = $this->reportMessage($user);
        $party = $report->party;

        $this->decide($report, 'excluded');

        $this->assertTrue($user->fresh()->isSuspended());
        $this->assertSame(0, $party->chatMessages()->count());
        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/api/v1/me')->assertUnauthorized();
        $this->flushHeaders();
        $this->getJson("/api/v1/listes/{$list->code}")->assertForbidden();
        $this->getJson("/api/v1/invitations/{$party->link}", ['X-Guest-Token' => 'tom'])->assertForbidden();
        $this->getJson("/api/v1/invitations/{$other->link}", ['X-Guest-Token' => 'ailleurs'])->assertForbidden();
        ['code' => $code] = MagicLink::issue('tom@example.com', null);
        $this->postJson('/api/v1/auth/magic-link/code', ['email' => 'tom@example.com', 'code' => $code])->assertJsonValidationErrors('code');

        $this->post(URL::temporarySignedRoute('moderation.reinstate', now()->addDay(), $report))->assertRedirect();
        $this->assertFalse($user->fresh()->isSuspended());
        $this->getJson("/api/v1/listes/{$list->code}")->assertOk();
    }

    public function test_excluding_a_guest_without_an_account_closes_only_that_party(): void
    {
        $report = $this->reportMessage();
        $link = $report->party->link;

        $this->decide($report, 'excluded');

        $this->getJson("/api/v1/invitations/{$link}", ['X-Guest-Token' => 'tom'])->assertForbidden();
        $this->getJson("/api/v1/invitations/{$link}")->assertOk();
    }

    public function test_a_reported_party_is_deleted_or_closed_with_its_host(): void
    {
        Mail::fake();
        Storage::fake(PartyPhoto::DISK);
        $make = function (): Report {
            $party = Party::factory()->create(['title' => 'Affreuse', 'starts_at' => now()->addWeek()]);
            Guest::factory()->for($party)->create(['email' => 'awa@example.com']);
            $this->postJson("/api/v1/invitations/{$party->link}/reports", ['type' => 'party', 'reason' => 'shocking'])->assertNoContent();

            return Report::query()->latest('id')->first();
        };

        $deleted = $make();
        $this->get(ReportDesk::link($deleted))->assertOk()->assertSee('Supprimer la soirée');
        $party = $deleted->party;
        $this->decide($deleted, 'removed');
        $this->assertModelMissing($party);
        Mail::assertSent(PartyCancelledMail::class, function (PartyCancelledMail $mail): bool {
            $mail->assertSeeInHtml('Kichill a annulé');

            return $mail->hasTo('awa@example.com');
        });

        $closed = $make();
        $link = $closed->party->link;
        $this->decide($closed, 'excluded');
        $this->assertModelExists($closed->party);
        $this->getJson("/api/v1/invitations/{$link}")->assertForbidden()->assertJsonPath('message', 'Cette page n’est plus disponible.');
        $this->get("/c/{$link}")->assertDontSee('Affreuse');
    }

    public function test_an_account_can_be_deleted_from_the_web_with_its_email(): void
    {
        Mail::fake();
        $user = User::factory()->create(['email' => 'lina@example.com']);
        Party::factory()->for($user, 'host')->create();
        $page = '/supprimer-mon-compte';

        $this->get($page)->assertOk()->assertSee('Recevoir le lien');
        $this->followingRedirects()->post($page, ['email' => 'inconnu@example.com'])->assertSee('Regarde tes e-mails');
        Mail::assertNothingSent();
        $this->followingRedirects()->post($page, ['email' => 'Lina@example.com'])->assertSee('Regarde tes e-mails');

        $url = Mail::sent(AccountDeletionMail::class)->first()->url;
        $this->get("{$page}/{$user->id}")->assertForbidden();
        $this->get($url)->assertOk()->assertSee('lina@example.com');
        $this->assertModelExists($user);
        // Le lien de l'e-mail ouvre la page, le bouton a le sien.
        $this->post("{$page}/{$user->id}")->assertForbidden();
        preg_match('/action="([^"]+)"/', $this->get($url)->getContent(), $found);

        $this->followingRedirects()->post(html_entity_decode($found[1]))->assertSee('C\'est fait', false);
        $this->assertModelMissing($user);
        $this->assertSame(0, Party::count());
        $this->get($url)->assertNotFound();
    }

    public function test_the_deletion_form_does_not_flood_an_address(): void
    {
        Mail::fake();
        foreach (range(1, 3) as $_) {
            $this->post('/supprimer-mon-compte', ['email' => 'lina@example.com'])->assertSessionHasNoErrors();
        }
        $this->post('/supprimer-mon-compte', ['email' => 'lina@example.com'])->assertSessionHasErrors('email');
    }

    public function test_the_terms_are_public_and_forbid_abuse(): void
    {
        $this->get('/conditions')->assertOk()->assertSee('ne tolère aucun contenu choquant')->assertSee('/supprimer-mon-compte');
    }

    private function reportMessage(?User $author = null): Report
    {
        $party = Party::factory()->create();
        $tom = Guest::factory()->for($party)->withToken(Report::count() ? 'tom2' : 'tom')->when($author, fn ($factory) => $factory->for($author))->create(['name' => 'Tom']);
        $witness = Report::count() ? 'awa2' : 'awa';
        Guest::factory()->for($party)->withToken($witness)->create();
        $message = ChatMessage::factory()->by($tom)->create(['body' => 'Une insulte']);
        $this->postJson("/api/v1/invitations/{$party->link}/reports", ['type' => 'message', 'id' => (string) $message->id, 'reason' => 'abuse'], ['X-Guest-Token' => $witness])->assertNoContent();

        return Report::query()->latest('id')->first();
    }

    private function action(Report $report): string
    {
        return URL::temporarySignedRoute('moderation.decide', now()->addDay(), $report);
    }

    private function decide(Report $report, string $decision): void
    {
        $this->post($this->action($report), ['decision' => $decision])->assertRedirect();
    }
}
