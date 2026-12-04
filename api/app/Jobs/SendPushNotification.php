<?php

namespace App\Jobs;

use App\Models\PushToken;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Envoie une notification push aux téléphones de quelques utilisateurs, via le service d'Expo.
 * Les jetons refusés par Expo (application désinstallée…) sont oubliés.
 */
class SendPushNotification implements ShouldQueue
{
    use Queueable;

    /** Messages par requête, au plus (limite du service d'Expo). */
    public const BATCH = 100;

    public int $tries = 3;

    /**
     * @param  list<int>  $userIds
     * @param  array<string, mixed>  $data  transmis à l'app (ex. href de l'écran à ouvrir)
     * @param  array<int, int>  $badges  pastille de l'icône, par utilisateur
     */
    public function __construct(
        public array $userIds,
        public string $title,
        public string $body,
        public array $data = [],
        public array $badges = [],
    ) {}

    public function handle(): void
    {
        $tokens = PushToken::query()->whereIn('user_id', $this->userIds)->get(['id', 'user_id', 'token']);

        foreach ($tokens->chunk(self::BATCH) as $batch) {
            $batch = $batch->values();
            $messages = $batch->map(fn (PushToken $token): array => array_filter([
                'to' => $token->token,
                'title' => $this->title,
                'body' => $this->body,
                'data' => $this->data ?: null,
                'sound' => 'default',
                'channelId' => 'default',
                'badge' => $this->badges[$token->user_id] ?? null,
            ], fn ($value): bool => $value !== null))->all();

            $accessToken = config('services.expo.access_token');
            $response = Http::acceptJson()
                ->when($accessToken, fn (PendingRequest $request) => $request->withToken($accessToken))
                ->timeout(10)
                ->post(config('services.expo.push_url'), $messages);

            if ($response->failed()) {
                Log::warning('Push Expo refusé', ['status' => $response->status(), 'body' => $response->json()]);
                $response->throw();
            }

            // Les tickets arrivent dans l'ordre des messages.
            foreach ($response->json('data', []) as $i => $ticket) {
                if (($ticket['details']['error'] ?? null) === 'DeviceNotRegistered') {
                    $batch[$i]?->delete();
                }
            }
        }
    }
}
