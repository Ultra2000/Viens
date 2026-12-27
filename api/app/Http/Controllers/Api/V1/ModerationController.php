<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\ReportReason;
use App\Http\Controllers\Controller;
use App\Mail\ReportMail;
use App\Models\ChatMessage;
use App\Models\Guest;
use App\Models\GuestMute;
use App\Models\Party;
use App\Models\PartyPhoto;
use App\Models\Report;
use App\Support\Activity;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Signaler un message, une photo ou la soirée elle-même, et masquer quelqu'un. L'auteur n'est jamais prévenu.
 * Pour bloquer quelqu'un de toute la soirée, c'est l'organisateur : PartyGuestController.
 */
class ModerationController extends Controller
{
    /**
     * L'organisateur est prévenu, sans savoir par qui ; l'éditeur de l'app aussi, par e-mail.
     * Celui qui signale ne voit plus le contenu.
     */
    public function report(Request $request, Party $party): Response
    {
        $reason = $request->validate(['reason' => ['required', Rule::enum(ReportReason::class)]])['reason'];
        [$guest, $isHost] = $this->viewer($request, $party);
        $content = $this->content($request, $party, $guest, $isHost);
        $isParty = $content instanceof Party;
        $byHost = $isParty || $content->by_host;

        if ($isHost ? $byHost : ($guest && ! $isParty && $content->guest_id === $guest->id)) {
            throw ValidationException::withMessages(['id' => 'C’est le tien : tu peux le retirer.']);
        }

        $reporter = $isHost ? 'host' : ($guest ? "guest:{$guest->id}" : null);
        // Un seul par personne et par contenu ; ceux qui n'ont que le lien (reporter nul) comptent pour une personne.
        $report = Report::firstOrCreate([
            'subject' => $request->input('type'),
            'subject_id' => (string) $content->getKey(),
            'reporter' => $reporter,
        ], [
            'party_id' => $party->id,
            'author_name' => $isParty ? $party->host->name : $content->author_name,
            'author_user_id' => $byHost ? $party->user_id : $content->guest?->user_id,
            'author_guest_id' => $byHost ? null : $content->guest_id,
            'by_host' => $byHost,
            'excerpt' => match (true) {
                $isParty => trim("{$party->title}\n{$party->description}"),
                $content instanceof PartyPhoto => null,
                default => $content->body,
            },
            'reason' => $reason,
        ]);

        if ($report->wasRecentlyCreated) {
            if (! $isHost && ! $byHost) {
                Activity::reported($party, $report);
            }

            $contact = config('app.legal.contact');
            if ($contact) {
                dispatch(fn () => rescue(fn () => Mail::to($contact)->send(new ReportMail($report))))->afterResponse();
            }
        }

        return response()->noContent();
    }

    /**
     * Ne plus voir les messages et les photos de l'auteur de ce contenu.
     */
    public function mute(Request $request, Party $party): Response
    {
        [$guest, $isHost] = $this->viewer($request, $party);
        abort_unless($guest, Response::HTTP_FORBIDDEN, $isHost ? 'Tu organises : retire plutôt cette personne de la liste.' : 'Réponds d’abord à l’invitation.');
        // La soirée n'a pas de guest_id : on ne masque pas l'organisateur.
        $authorId = $this->content($request, $party, $guest, false)->guest_id;

        if (! $authorId || $authorId === $guest->id) {
            throw ValidationException::withMessages(['id' => 'On ne peut pas masquer cette personne.']);
        }

        GuestMute::firstOrCreate(['guest_id' => $guest->id, 'muted_guest_id' => $authorId]);

        return response()->noContent();
    }

    public function unmute(Request $request, Party $party, GuestMute $mute): Response
    {
        [$guest] = $this->viewer($request, $party);
        abort_unless($guest && $mute->guest_id === $guest->id, Response::HTTP_NOT_FOUND);

        $mute->delete();

        return response()->noContent();
    }

    /**
     * Le message (pour un membre de la discussion), la photo ou la soirée (pour qui a le lien) dont on parle.
     */
    private function content(Request $request, Party $party, ?Guest $guest, bool $isHost): ChatMessage|PartyPhoto|Party
    {
        if ($request->input('type') === Report::PARTY) {
            return $party;
        }

        $data = $request->validate([
            'type' => ['required', Rule::in([Report::MESSAGE, Report::PHOTO])],
            'id' => ['required', 'string', 'max:26'],
        ]);

        if ($data['type'] === Report::PHOTO) {
            return $party->photos()->findOrFail($data['id']);
        }

        abort_unless($guest || $isHost, Response::HTTP_FORBIDDEN, 'Réponds d’abord à l’invitation.');

        return $party->chatMessages()->where('kind', '!=', ChatMessage::EVENT)->findOrFail($data['id']);
    }

    /**
     * @return array{0: Guest|null, 1: bool}
     */
    private function viewer(Request $request, Party $party): array
    {
        $isHost = $request->user('sanctum')?->id === $party->user_id;

        return [$isHost ? null : Guest::fromRequest($party, $request), $isHost];
    }
}
