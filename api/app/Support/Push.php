<?php

namespace App\Support;

use App\Jobs\SendPushNotification;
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
}
