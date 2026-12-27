<?php

namespace App\Http\Controllers;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * Les pages de l'app web exportée (WEB_EXPORT_PATH), servies sur le même domaine que l'API.
 * Un fichier par écran ; ceux qui portent un identifiant s'appellent « [id].html ».
 */
class WebAppController extends Controller
{
    public function __invoke(Request $request): Response|RedirectResponse
    {
        // Une adresse de l'API qui n'existe pas reste une erreur de l'API.
        abort_if($request->is('api', 'api/*'), Response::HTTP_NOT_FOUND);

        $root = config('app.web_export_path');

        if (! $root) {
            // En développement, l'app web tourne à part (expo start).
            abort_unless($request->path() === '/', Response::HTTP_NOT_FOUND);

            return redirect()->away((string) config('app.frontend_url'));
        }

        $page = $this->find($root, $request->path() === '/' ? ['index'] : explode('/', $request->path()));

        return response((string) file_get_contents($page ?? $root.'/+not-found.html'), $page ? Response::HTTP_OK : Response::HTTP_NOT_FOUND);
    }

    /**
     * L'adresse demandée est comparée aux noms présents, jamais ajoutée à un chemin : on ne peut pas sortir du dossier.
     *
     * @param  list<string>  $segments
     */
    private function find(string $directory, array $segments): ?string
    {
        // Écarte « .. », les fichiers d'Expo (+not-found, _sitemap) et les groupes d'écrans « (onglets) ».
        $names = array_values(array_filter(scandir($directory) ?: [], fn (string $name): bool => ! in_array($name[0], ['.', '+', '_', '('], true)));
        $last = count($segments) === 1;
        $suffix = $last ? '.html' : '';
        $dynamic = array_values(array_filter($names, fn (string $name): bool => preg_match('/^\[\w+\]'.preg_quote($suffix, '/').'$/', $name) === 1));

        foreach ([$segments[0].$suffix, ...$dynamic] as $name) {
            if (! in_array($name, $names, true)) {
                continue;
            }

            $path = "{$directory}/{$name}";
            $found = $last ? $path : (is_dir($path) ? $this->find($path, array_slice($segments, 1)) : null);

            if ($found) {
                return $found;
            }
        }

        return null;
    }
}
