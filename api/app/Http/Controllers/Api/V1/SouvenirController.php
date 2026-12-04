<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Party;
use App\Models\PartyPhoto;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * « Souvenirs » : les soirées (organisées ou où j'étais invité) qui ont des photos,
 * de la plus récente à la plus ancienne, avec leur album souvenir.
 */
class SouvenirController extends Controller
{
    /** Photos en couverture d'une soirée. */
    private const COVERS = 3;

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $parties = Party::query()
            ->where(fn (Builder $query) => $query
                ->whereBelongsTo($user, 'host')
                ->orWhereHas('guests', fn (Builder $guests) => $guests->whereBelongsTo($user)))
            ->whereHas('photos')
            ->withCount([...Party::photoCounts(), 'photos as album_count' => fn ($query) => $query->where('in_album', true)])
            ->orderByDesc('starts_at')
            ->get();

        // Couvertures : l'album d'abord, sinon les plus récentes.
        $covers = PartyPhoto::query()
            ->whereIn('party_id', $parties->modelKeys())
            ->orderByDesc('in_album')
            ->latest()
            ->get(['id', 'party_id', 'thumb_path', 'in_album', 'created_at'])
            ->groupBy('party_id')
            ->map(fn ($photos) => $photos->take(self::COVERS)->map(fn (PartyPhoto $photo): string => $photo->thumbUrl())->values());

        return response()->json([
            'parties' => $parties->map(fn (Party $party): array => [
                'id' => $party->id,
                'code' => $party->code,
                'title' => $party->title,
                'color' => $party->color->value,
                'at' => $party->starts_at?->toIso8601String(),
                'isHost' => $party->user_id === $user->id,
                'photos' => (int) $party->photos_count,
                'authors' => (int) $party->photo_authors_count,
                'album' => (int) $party->album_count,
                'covers' => $covers->get($party->id, collect()),
            ])->values(),
        ]);
    }
}
