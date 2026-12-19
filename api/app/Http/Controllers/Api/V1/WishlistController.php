<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreWishlistRequest;
use App\Http\Resources\WishlistResource;
use App\Models\Wishlist;
use App\Support\Activity;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * Les listes d'envies de la personne fêtée : créer, suivre, modifier, supprimer.
 */
class WishlistController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $wishlists = Wishlist::query()
            ->whereBelongsTo($request->user(), 'owner')
            ->with(['owner', 'items'])
            ->latest()
            ->get();

        return WishlistResource::collection($wishlists);
    }

    public function store(StoreWishlistRequest $request): JsonResponse
    {
        $data = $request->validated();

        $wishlist = DB::transaction(function () use ($request, $data): Wishlist {
            $wishlist = $request->user()->wishlists()->create([
                'title' => trim($data['title']),
                'color' => $data['color'],
                'occasion' => $data['occasion'] ?? 'anniversaire',
                'occasion_on' => $data['occasionOn'] ?? null,
                'note' => self::clean($data['note'] ?? null),
                'currency' => $request->currency(),
            ]);

            foreach (array_values($data['items'] ?? []) as $i => $item) {
                $wishlist->items()->create([...WishItemController::attributes($item), 'position' => $i]);
            }

            return $wishlist;
        });

        return (new WishlistResource($wishlist->load(['owner', 'items'])))
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    public function show(Wishlist $wishlist): WishlistResource
    {
        Gate::authorize('view', $wishlist);

        return new WishlistResource($wishlist->load(['owner', 'items']));
    }

    public function update(StoreWishlistRequest $request, Wishlist $wishlist): WishlistResource
    {
        Gate::authorize('update', $wishlist);

        $data = $request->validated();
        $wishlist->fill(array_filter([
            'title' => isset($data['title']) ? trim($data['title']) : null,
            'color' => $data['color'] ?? null,
            'occasion' => $data['occasion'] ?? null,
        ], fn ($value): bool => $value !== null));

        if (array_key_exists('occasionOn', $data)) {
            $wishlist->occasion_on = $data['occasionOn'];
        }
        if (array_key_exists('note', $data)) {
            $wishlist->note = self::clean($data['note']);
        }
        $wishlist->save();

        return new WishlistResource($wishlist->load(['owner', 'items']));
    }

    public function destroy(Wishlist $wishlist): Response
    {
        Gate::authorize('delete', $wishlist);

        $wishlist->delete();
        Activity::forget($wishlist->owner, "/liste/{$wishlist->id}");

        return response()->noContent();
    }

    private static function clean(?string $text): ?string
    {
        $text = trim((string) $text);

        return $text === '' ? null : $text;
    }
}
