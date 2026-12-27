<?php

namespace App\Support;

use App\Models\ChatMessage;
use App\Models\ChatPollVote;
use App\Models\Guest;
use App\Models\GuestMute;
use App\Models\Party;
use App\Models\PartyPhoto;
use App\Models\Report;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

/**
 * Retirer ou bloquer un invité (organisateur), masquer quelqu'un ou un contenu signalé (chacun pour soi).
 */
class Moderation
{
    /**
     * Retire un invité : sa réponse, ce qu'il ramène, ses votes. Ses messages et ses photos restent, sauf s'il est bloqué.
     * Bloqué, son appareil et son compte n'ouvrent plus la soirée.
     */
    public static function removeGuest(Party $party, Guest $guest, bool $block): void
    {
        $photos = $block ? $party->photos()->whereBelongsTo($guest)->get() : collect();

        DB::transaction(function () use ($party, $guest, $block): void {
            if ($block) {
                $party->blocks()->create([
                    'user_id' => $guest->user_id,
                    'name' => $guest->name,
                    'token_hash' => $guest->token_hash,
                ]);
            }

            BringList::forget($party, $guest);
            ChatPollVote::query()->where('voter', "guest:{$guest->id}")->delete();
            // « Awa vient » n'est plus vrai.
            $party->chatMessages()
                ->whereBelongsTo($guest)
                ->when(! $block, fn ($query) => $query->where('kind', ChatMessage::EVENT))
                ->delete();
            $guest->delete();
        });

        // Un par un : chaque photo efface aussi ses fichiers.
        $photos->each(fn (PartyPhoto $photo) => $photo->delete());
    }

    /**
     * Supprime la soirée, avec ses photos ; les invités qui comptaient venir sont prévenus.
     *
     * @param  string|null  $by  qui l'annule, si ce n'est pas l'organisateur
     * @return array{told: int, toTell: list<string>}
     */
    public static function deleteParty(Party $party, ?string $by = null): array
    {
        $cancellation = Cancellation::of($party);
        $party->delete();
        PhotoStorage::forget($party);
        Activity::forget($party->host, "/soiree/{$party->id}");
        Activity::forgetLink("/c/{$party->link}");

        return $cancellation->announce($by);
    }

    /**
     * Sans ce que cet invité a masqué ou signalé.
     *
     * @template T of HasMany
     *
     * @param  T  $query  messages ou photos d'une soirée
     * @return T
     */
    public static function visibleTo(?Guest $viewer, HasMany $query, string $subject): HasMany
    {
        if (! $viewer) {
            return $query;
        }

        $muted = GuestMute::query()->where('guest_id', $viewer->id)->pluck('muted_guest_id');
        $reported = Report::query()->where('subject', $subject)->where('reporter', "guest:{$viewer->id}")->pluck('subject_id');

        return $query
            ->when($muted->isNotEmpty(), fn ($query) => $query->where(fn ($query) => $query
                ->whereNull('guest_id')
                ->orWhereNotIn('guest_id', $muted)
                ->when($subject === Report::MESSAGE, fn ($query) => $query->orWhere('kind', ChatMessage::EVENT))))
            ->when($reported->isNotEmpty(), fn ($query) => $query->whereKeyNot($reported->all()));
    }

    /**
     * Ceux que cet invité a masqués, pour pouvoir les réafficher.
     *
     * @return list<array{id: string, name: string}>
     */
    public static function mutedBy(?Guest $viewer): array
    {
        return $viewer
            ? GuestMute::query()->where('guest_id', $viewer->id)->with('mutedGuest:id,name')->get()
                ->map(fn (GuestMute $mute): array => ['id' => (string) $mute->id, 'name' => $mute->mutedGuest->name])->all()
            : [];
    }
}
