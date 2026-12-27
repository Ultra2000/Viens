<?php

namespace App\Support;

use App\Enums\Rsvp;
use App\Models\ChatMessage;
use App\Models\Guest;
use App\Models\GuestMute;
use App\Models\Party;
use Illuminate\Support\Str;

/**
 * La discussion d'une soirée : les événements écrits tout seuls, et les notifications des nouveaux messages.
 */
class Chat
{
    /**
     * Après une réponse : « Awa vient (avec 2 personnes) », « Awa ramène le dessert ».
     * Seulement ce qui change, pour ne pas remplir la discussion quand on modifie sa réponse.
     */
    public static function responded(Party $party, Guest $guest, ?Rsvp $before, ?string $bringBefore): void
    {
        if ($guest->rsvp !== Rsvp::Yes) {
            return;
        }

        $bring = $guest->bringSummary();

        if ($before !== Rsvp::Yes) {
            $with = $guest->plus_ones > 0 ? " avec {$guest->plus_ones} personne".($guest->plus_ones > 1 ? 's' : '') : '';
            self::event($party, $guest, "{$guest->name} vient{$with}");
        }

        if ($bring !== null && $bring !== $bringBefore) {
            self::event($party, $guest, "{$guest->name} ramène {$bring}");
        }
    }

    private static function event(Party $party, Guest $guest, string $body): void
    {
        $party->chatMessages()->create([
            'guest_id' => $guest->id,
            'by_host' => false,
            'author_name' => $guest->name,
            'author_color' => $guest->color,
            'kind' => ChatMessage::EVENT,
            'body' => $body,
        ]);
    }

    /**
     * Prévient par push les autres membres qui ont l'app (organisateur, invités qui ne disent pas « non »).
     */
    public static function notify(ChatMessage $message, ChatMember $author): void
    {
        $party = $author->party;
        $userIds = $party->guests()
            ->whereNotNull('user_id')
            // Pas à ceux qui ont masqué l'auteur.
            ->when($author->guest, fn ($query) => $query->whereNotIn('id', GuestMute::query()->where('muted_guest_id', $author->guest->id)->select('guest_id')))
            ->where(fn ($query) => $query->whereNull('rsvp')->orWhere('rsvp', '!=', Rsvp::No->value))
            ->pluck('user_id')
            ->push($party->user_id)
            ->reject(fn (int $id): bool => $id === $author->userId());

        $body = $message->kind === ChatMessage::POLL
            ? "{$author->name()} lance un sondage : {$message->body}"
            : "{$author->name()} : {$message->body}";

        Push::send($userIds, $party->title, Str::limit($body, 140), ['href' => "/c/{$party->link}/discussion"]);
    }
}
