<?php

namespace App\Support;

use App\Models\ChatMessage;
use App\Models\Party;
use App\Models\PartyPhoto;
use App\Models\Report;
use App\Models\User;
use Illuminate\Support\Facades\URL;

/**
 * Les décisions de l'éditeur sur un signalement : ne rien faire, retirer le contenu, ou exclure son auteur.
 * Les pages s'ouvrent par des liens signés, reçus par e-mail ou donnés par « php artisan moderation:link ».
 */
class ReportDesk
{
    public const KEPT = 'kept';

    public const REMOVED = 'removed';

    public const EXCLUDED = 'excluded';

    /** Durée de vie d'un lien vers un signalement. */
    private const LINK_DAYS = 30;

    public static function content(Report $report): ChatMessage|PartyPhoto|Party|null
    {
        return match ($report->subject) {
            Report::PHOTO => PartyPhoto::find($report->subject_id),
            Report::PARTY => Party::find($report->subject_id),
            default => ChatMessage::find($report->subject_id),
        };
    }

    public static function decide(Report $report, string $decision): void
    {
        $content = self::content($report);

        if ($decision === self::EXCLUDED) {
            self::exclude($report);
        }

        // Exclure l'organisateur ferme déjà sa soirée : on ne l'efface pas, la décision peut être annulée.
        if ($content && ($decision === self::REMOVED || ($decision === self::EXCLUDED && ! $content instanceof Party))) {
            $content instanceof Party
                ? Moderation::deleteParty($content, (string) config('app.name'))
                : $content->delete();
        }

        // Le même contenu a pu être signalé par plusieurs personnes.
        Report::query()
            ->where('subject', $report->subject)
            ->where('subject_id', $report->subject_id)
            ->update(['handled_at' => now(), 'decision' => $decision]);
    }

    /**
     * Son compte est fermé, et il n'ouvre plus la soirée où on l'a signalé. Sans compte, seule la soirée lui est fermée.
     */
    private static function exclude(Report $report): void
    {
        $report->authorUser?->suspend();

        if ($report->party && $report->authorGuest) {
            Moderation::removeGuest($report->party, $report->authorGuest, block: $report->authorGuest->user_id !== $report->party->user_id);
        }
    }

    public static function reinstate(User $user): void
    {
        $user->forceFill(['suspended_at' => null])->save();
    }

    public static function link(Report $report): string
    {
        return URL::temporarySignedRoute('moderation.show', now()->addDays(self::LINK_DAYS), $report);
    }

    public static function listLink(): string
    {
        return URL::temporarySignedRoute('moderation.index', now()->addDays(self::LINK_DAYS));
    }
}
