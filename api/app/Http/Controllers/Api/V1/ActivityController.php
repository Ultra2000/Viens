<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Notifications\ActivityNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Notifications\DatabaseNotification;

/**
 * Le fil d'activité de l'organisateur connecté (écran « Activité »).
 */
class ActivityController extends Controller
{
    /** Nombre de lignes renvoyées (les plus récentes). */
    public const SHOWN = 50;

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $items = $user->notifications()
            ->where('type', ActivityNotification::class)
            ->latest()
            ->limit(self::SHOWN)
            ->get();

        return response()->json([
            'unread' => $user->unreadNotifications()->where('type', ActivityNotification::class)->count(),
            'items' => $items->map(fn (DatabaseNotification $n): array => [
                'id' => $n->id,
                'kind' => $n->data['kind'] ?? 'rsvp',
                'title' => $n->data['title'] ?? '',
                'detail' => $n->data['detail'] ?? '',
                'actor' => $n->data['actor'] ?? null,
                'href' => $n->data['href'] ?? '/',
                'at' => $n->created_at?->toIso8601String(),
                'read' => $n->read_at !== null,
            ])->values(),
        ]);
    }

    /**
     * Tout marquer comme lu (en ouvrant l'écran Activité).
     */
    public function read(Request $request): Response
    {
        $request->user()->unreadNotifications()->update(['read_at' => now()]);

        return response()->noContent();
    }
}
