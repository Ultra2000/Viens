<?php

namespace App\Http\Controllers;

use App\Models\Report;
use App\Support\ReportDesk;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

/**
 * Les pages de l'éditeur pour traiter les signalements. Ouvertes par un lien signé, sans compte :
 * ouvrir la page ne change rien, seuls les boutons agissent.
 */
class ReportDeskController extends Controller
{
    public function index(): Response
    {
        return $this->page('moderation.index', [
            'pending' => Report::query()->whereNull('handled_at')->oldest('id')->get()->unique(fn (Report $report): string => $report->subject.$report->subject_id),
            'handled' => Report::query()->whereNotNull('handled_at')->latest('handled_at')->limit(30)->get()->unique(fn (Report $report): string => $report->subject.$report->subject_id),
        ]);
    }

    public function show(Report $report): Response
    {
        return $this->page('moderation.show', [
            'report' => $report->load(['party.host', 'authorUser']),
            'content' => ReportDesk::content($report),
            'times' => Report::query()->where('subject', $report->subject)->where('subject_id', $report->subject_id)->count(),
        ]);
    }

    public function decide(Request $request, Report $report): RedirectResponse
    {
        $decision = $request->validate([
            'decision' => ['required', Rule::in([ReportDesk::KEPT, ReportDesk::REMOVED, ReportDesk::EXCLUDED])],
        ])['decision'];
        abort_if($report->handled_at !== null, Response::HTTP_CONFLICT, 'Ce signalement est déjà traité.');

        ReportDesk::decide($report, $decision);

        return redirect()->to(ReportDesk::link($report));
    }

    public function reinstate(Report $report): RedirectResponse
    {
        abort_unless($report->authorUser, Response::HTTP_NOT_FOUND);
        ReportDesk::reinstate($report->authorUser);

        return redirect()->to(ReportDesk::link($report));
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function page(string $view, array $data): Response
    {
        return response()->view($view, $data)
            ->header('Cache-Control', 'no-store, private')
            ->header('Referrer-Policy', 'no-referrer')
            ->header('X-Robots-Tag', 'noindex');
    }
}
