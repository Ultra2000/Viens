<?php

namespace App\Support;

use App\Enums\Rsvp;
use App\Jobs\SendPushNotification;
use App\Models\Guest;
use App\Models\Party;
use App\Models\PushToken;

/**
 * Point d'entrée des notifications push. N'envoie rien aux utilisateurs sans téléphone enregistré.
 * L'envoi part après la réponse HTTP : l'app n'attend jamais le service d'Expo.
 */
class Push
{
    /**
     * @param  iterable<int>  $userIds
     * @param  array<string, mixed>  $data
     * @param  array<int, int>  $badges  pastille de l'icône, par utilisateur
     */
    public static function send(iterable $userIds, string $title, string $body, array $data = [], array $badges = []): void
    {
        $userIds = collect($userIds)->filter()->unique()->values();

        if ($userIds->isEmpty() || ! PushToken::query()->whereIn('user_id', $userIds)->exists()) {
            return;
        }

        SendPushNotification::dispatch($userIds->all(), $title, $body, $data, $badges)->afterResponse();
    }

    /**
     * Un changement de date ou de lieu, aux invités qui ont l'app et ne disent pas « non ».
     * L'adresse n'est jamais écrite dans la notification, et son changement n'est signalé qu'à ceux qui peuvent la voir.
     *
     * @param  list<string>  $lines
     */
    public static function partyChanged(Party $party, array $lines, bool $addressChanged): void
    {
        $party->guests()
            ->whereNotNull('user_id')
            ->where('user_id', '!=', $party->user_id)
            ->where(fn ($query) => $query->whereNull('rsvp')->orWhere('rsvp', '!=', Rsvp::No->value))
            ->get()
            ->groupBy(fn (Guest $guest): string => implode(' ', $addressChanged && $party->addressVisibleTo($guest)
                ? [...$lines, 'L’adresse a été mise à jour.']
                : $lines))
            ->reject(fn ($guests, string $body): bool => $body === '')
            ->each(fn ($guests, string $body) => self::send($guests->pluck('user_id'), $party->title, $body, ['href' => "/c/{$party->link}"]));
    }
}
