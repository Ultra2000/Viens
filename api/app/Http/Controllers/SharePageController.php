<?php

namespace App\Http\Controllers;

use App\Models\Party;
use App\Support\SharePoster;
use Carbon\CarbonInterface;
use Illuminate\Http\Response;

/**
 * La page d'un lien d'invitation, avec son aperçu pour les messageries.
 * WhatsApp et les autres lisent le HTML sans lancer l'app : le titre et l'image doivent y être dès la réponse.
 */
class SharePageController extends Controller
{
    /**
     * La page web exportée de l'app (WEB_EXPORT_PATH), à laquelle on ajoute l'aperçu.
     * Sans export (développement), une page minimale qui renvoie vers l'app web.
     */
    public function show(string $link): Response
    {
        $party = Party::query()->with('host')->whereHas('host', fn ($query) => $query->whereNull('suspended_at'))->firstWhere('link', $link);
        $preview = view('partage.apercu', $this->preview($party))->render();
        $exported = config('app.web_export_path') ? config('app.web_export_path').'/c/[code].html' : null;

        if ($exported && is_file($exported)) {
            $html = preg_replace('/<title\b[^>]*>.*?<\/title>/s', '', (string) file_get_contents($exported));

            return response(str_replace('</head>', $preview.'</head>', (string) $html));
        }

        return response()->view('partage.renvoi', [
            'preview' => $preview,
            'url' => rtrim((string) config('app.frontend_url'), '/').'/c/'.rawurlencode($link),
        ]);
    }

    public function image(Party $party): Response
    {
        $image = SharePoster::render($party);

        return response($image)
            ->header('Content-Type', getimagesizefromstring($image)['mime'])
            ->header('Cache-Control', 'public, max-age=86400');
    }

    /**
     * Ce que voit toute personne qui reçoit le lien : jamais l'adresse, ni le nom des invités.
     *
     * @return array{title: string, description: string, image: ?string, url: ?string}
     */
    private function preview(?Party $party): array
    {
        if ($party === null) {
            return ['title' => config('app.name'), 'description' => 'Organise tes soirées. Retrouve tes amis. Garde les souvenirs.', 'image' => null, 'url' => null];
        }

        $over = $party->isOver();

        return [
            'title' => $over ? $party->title : "{$party->host->name} t’invite : {$party->title}",
            'description' => match (true) {
                $over => 'La soirée est passée, place aux souvenirs.',
                $party->isPoll() => 'Vote pour la date qui te va, en un clic.',
                default => $this->day($party->starts_at).' · Réponds en un clic, sans appli.',
            },
            // La version change avec la soirée : les messageries gardent les images longtemps.
            'image' => route('share.image', ['party' => $party, 'format' => $party->cover_path ? 'jpg' : 'png', 'v' => $party->updated_at?->timestamp]),
            'url' => $party->shareUrl(),
        ];
    }

    /**
     * « Sam. 26 déc. », sans l'heure : le serveur ne connaît pas le fuseau de la soirée.
     * Le jour est lu à UTC−5, où une soirée tombe le bon jour, qu'elle ait lieu en Europe, en Afrique ou en Amérique.
     */
    private function day(CarbonInterface $date): string
    {
        return ucfirst($date->copy()->setTimezone('-05:00')->locale('fr')->isoFormat('ddd D MMM'));
    }
}
