<?php

namespace Tests\Feature;

use App\Enums\PartyKind;
use App\Enums\PosterColor;
use App\Enums\Rsvp;
use App\Models\Guest;
use App\Models\Party;
use App\Models\User;
use App\Support\SharePoster;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\File;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class SharePreviewTest extends TestCase
{
    use RefreshDatabase;

    private function party(array $attributes = []): Party
    {
        return Party::factory()->for(User::factory()->create(['name' => 'Camille']), 'host')->create([
            'title' => 'Crémaillère "chez nous" <3',
            'starts_at' => '2027-06-12 18:00:00',
            'address' => '12 rue Oberkampf',
            ...$attributes,
        ]);
    }

    public function test_the_link_shows_who_invites_and_when(): void
    {
        $this->travelTo('2027-06-01');
        $party = $this->party();
        Guest::factory()->for($party)->rsvp(Rsvp::Yes)->create(['name' => 'Bartholomé']);

        $this->get("/c/{$party->link}")
            ->assertOk()
            ->assertSee('<meta property="og:title" content="Camille t’invite : Crémaillère &quot;chez nous&quot; &lt;3">', false)
            ->assertSee('Sam. 12 juin · Réponds en un clic')
            ->assertSee("/c/{$party->link}/apercu.png?v=", false)
            ->assertDontSee('Oberkampf')
            ->assertDontSee('Bartholomé');
    }

    #[DataProvider('evenings')]
    public function test_the_day_is_right_wherever_the_party_is(string $utc): void
    {
        $this->travelTo('2027-06-01');

        $this->get('/c/'.$this->party(['starts_at' => $utc])->link)->assertSee('Sam. 12 juin');
    }

    public static function evenings(): array
    {
        return [
            'Paris, déjeuner' => ['2027-06-12 10:00:00'],
            'Cotonou, 20h' => ['2027-06-12 19:00:00'],
            'Montréal, 21h' => ['2027-06-13 01:00:00'],
        ];
    }

    public function test_poll_and_past_parties_have_their_own_text(): void
    {
        $this->get('/c/'.Party::factory()->poll()->create()->link)->assertSee('Vote pour la date');
        $this->get('/c/'.$this->party(['starts_at' => now()->subDays(2)])->link)
            ->assertSee('place aux souvenirs')
            ->assertDontSee('Réponds en un clic');
    }

    public function test_an_unknown_link_or_a_short_code_reveals_nothing(): void
    {
        $party = $this->party(['title' => 'Secret']);
        $party->forceFill(['code' => 'k7x2'])->save();

        foreach (['inconnu', 'k7x2'] as $link) {
            $this->get("/c/{$link}")->assertOk()->assertSee('Kichill')->assertDontSee('Secret')->assertDontSee('og:image');
        }
        $this->get('/c/k7x2/apercu.png')->assertNotFound();
    }

    public function test_the_exported_page_keeps_the_app_and_gains_the_preview(): void
    {
        $dir = storage_path('framework/testing/export');
        File::ensureDirectoryExists("{$dir}/c");
        File::put("{$dir}/c/[code].html", '<html><head><title data-rh="true">Invitation</title></head><body><script src="/app.js"></script></body></html>');
        config(['app.web_export_path' => $dir]);

        $html = $this->get('/c/'.$this->party()->link)->assertOk()->assertSee('/app.js', false)->assertSee('og:image')->getContent();
        File::deleteDirectory($dir);

        $this->assertSame(1, substr_count($html, '<title'));
        $this->assertStringNotContainsString('location.replace', $html);
    }

    public function test_every_kind_and_color_has_a_light_enough_image(): void
    {
        $party = $this->party();

        foreach (PartyKind::cases() as $kind) {
            foreach (PosterColor::cases() as $color) {
                $this->assertFileExists(resource_path("posters/{$kind->value}-{$color->value}.png"));
            }
        }

        $png = $this->get("/c/{$party->link}/apercu.png")->assertOk()->assertHeader('Content-Type', 'image/png')->getContent();
        $this->assertSame([SharePoster::WIDTH, SharePoster::HEIGHT], array_slice(getimagesizefromstring($png), 0, 2));
        $this->assertLessThan(300_000, strlen($png));
    }

    public function test_titles_the_font_cannot_write_still_give_an_image(): void
    {
        foreach (['🎉🎉', str_repeat('a', 60), 'Très '.str_repeat('longue soirée ', 6)] as $title) {
            $this->assertNotEmpty(SharePoster::render($this->party(['title' => $title])));
        }
    }
}
