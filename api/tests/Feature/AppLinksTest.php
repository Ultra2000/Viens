<?php

namespace Tests\Feature;

use Tests\TestCase;

class AppLinksTest extends TestCase
{
    public function test_the_files_do_not_exist_without_the_store_identifiers(): void
    {
        config(['app.native.apple_team_id' => null, 'app.native.android_certificates' => []]);

        $this->get('/.well-known/apple-app-site-association')->assertNotFound();
        $this->get('/.well-known/assetlinks.json')->assertNotFound();
    }

    public function test_ios_and_android_can_check_that_the_app_opens_our_links(): void
    {
        config(['app.native.apple_team_id' => 'ABCDE12345', 'app.native.android_certificates' => ['AA:BB', 'CC:DD']]);

        $this->get('/.well-known/apple-app-site-association')
            ->assertOk()
            ->assertHeader('Content-Type', 'application/json')
            ->assertJsonPath('applinks.details.0.appIDs', ['ABCDE12345.com.kichill.app'])
            ->assertJsonPath('applinks.details.0.components.0', ['/' => '/c/*']);
        $this->get('/.well-known/assetlinks.json')
            ->assertOk()
            ->assertHeader('Content-Type', 'application/json')
            ->assertJsonPath('0.target.package_name', 'com.kichill.app')
            ->assertJsonPath('0.target.sha256_cert_fingerprints', ['AA:BB', 'CC:DD']);
    }

    /** Le site et l'app doivent parler de la même app, du même domaine et des mêmes liens. */
    public function test_the_app_config_matches(): void
    {
        $app = json_decode((string) file_get_contents(base_path('../app.json')), true)['expo'];
        $links = collect($app['android']['intentFilters'][0]['data']);
        $host = parse_url((string) config('app.share_url'), PHP_URL_HOST);

        $this->assertSame(config('app.native.id'), $app['ios']['bundleIdentifier']);
        $this->assertSame(config('app.native.id'), $app['android']['package']);
        $this->assertSame(["applinks:{$host}"], $app['ios']['associatedDomains']);
        $this->assertSame([$host], $links->pluck('host')->unique()->all());
        $this->assertSame(['/c/', '/t/', '/l/', '/k/'], $links->pluck('pathPrefix')->all());
    }
}
