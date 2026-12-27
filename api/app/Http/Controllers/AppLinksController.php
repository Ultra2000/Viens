<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;

/**
 * Les deux fichiers lus par iOS et Android pour vérifier que l'app a le droit d'ouvrir les liens de ce domaine.
 * Sans leur identifiant (APPLE_TEAM_ID, ANDROID_CERT_SHA256), ils n'existent pas : les liens s'ouvrent dans le navigateur.
 */
class AppLinksController extends Controller
{
    /** Les liens partagés : soirée, tirage, liste d'envies, cadeau commun. */
    private const PATHS = ['/c/*', '/t/*', '/l/*', '/k/*'];

    public function apple(): JsonResponse
    {
        $team = config('app.native.apple_team_id');
        abort_unless($team, 404);
        $app = $team.'.'.config('app.native.id');

        return response()->json(['applinks' => ['details' => [[
            'appIDs' => [$app],
            'components' => array_map(fn (string $path): array => ['/' => $path], self::PATHS),
        ]]]], options: JSON_UNESCAPED_SLASHES);
    }

    public function android(): JsonResponse
    {
        $certificates = config('app.native.android_certificates');
        abort_unless($certificates, 404);

        return response()->json([[
            'relation' => ['delegate_permission/common.handle_all_urls'],
            'target' => [
                'namespace' => 'android_app',
                'package_name' => config('app.native.id'),
                'sha256_cert_fingerprints' => $certificates,
            ],
        ]], options: JSON_UNESCAPED_SLASHES);
    }
}
