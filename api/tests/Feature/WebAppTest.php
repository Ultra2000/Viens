<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\File;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class WebAppTest extends TestCase
{
    use RefreshDatabase;

    private string $export;

    protected function setUp(): void
    {
        parent::setUp();
        $this->export = sys_get_temp_dir().'/kichill-web-'.uniqid();

        foreach (['index', 'creer', '+not-found', '_sitemap', '(onglets)/index', 'c/[code]', 'c/[code]/photos', 'soiree/[id]', 'soiree/[id]/modifier', 'liste/creer', 'liste/[id]'] as $page) {
            File::ensureDirectoryExists(dirname("{$this->export}/{$page}"));
            File::put("{$this->export}/{$page}.html", "<html><head><title>x</title></head>page {$page}</html>");
        }
        File::put("{$this->export}/secret.txt", 'secret');
        config(['app.web_export_path' => $this->export]);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->export);
        parent::tearDown();
    }

    #[DataProvider('pages')]
    public function test_each_address_opens_its_screen(string $url, string $page): void
    {
        $this->get($url)->assertOk()->assertSee("page {$page}<", false);
    }

    /**
     * @return list<array{string, string}>
     */
    public static function pages(): array
    {
        return [
            ['/', 'index'],
            ['/creer', 'creer'],
            ['/c/abc', 'c/[code]'],
            ['/c/abc/photos', 'c/[code]/photos'],
            ['/soiree/01abc', 'soiree/[id]'],
            ['/soiree/01abc/modifier?x=1', 'soiree/[id]/modifier'],
            ['/liste/creer', 'liste/creer'],
            ['/liste/42', 'liste/[id]'],
        ];
    }

    #[DataProvider('unknown')]
    public function test_the_rest_is_not_found(string $url): void
    {
        $this->get($url)->assertNotFound()->assertSee('page +not-found');
    }

    /**
     * @return list<array{string}>
     */
    public static function unknown(): array
    {
        return [['/nulle-part'], ['/soiree'], ['/soiree/1/2/3'], ['/secret.txt'], ['/secret'], ['/_sitemap'], ['/(onglets)/index'], ['/c/../../.env'], ['/liste/%2e%2e/creer'], ['/soiree/..%2f..%2f.env/modifier/x']];
    }

    public function test_an_unknown_api_address_stays_an_api_error(): void
    {
        $this->get('/api/v1/nulle-part')->assertNotFound()->assertJsonStructure(['message']);
    }

    public function test_reading_a_page_leaves_no_cookie(): void
    {
        foreach (['/', '/c/abc', '/creer', '/conditions', '/confidentialite'] as $url) {
            $this->assertSame([], $this->get($url)->assertOk()->headers->getCookies(), $url);
        }
        // Le formulaire en a besoin, lui.
        $this->assertNotSame([], $this->get('/supprimer-mon-compte')->headers->getCookies());
    }

    public function test_without_an_export_the_home_page_leads_to_the_development_app(): void
    {
        config(['app.web_export_path' => null]);

        $this->get('/')->assertRedirect(config('app.frontend_url'));
        $this->get('/creer')->assertNotFound();
    }
}
