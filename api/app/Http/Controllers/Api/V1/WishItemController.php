<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\WishItemRequest;
use App\Http\Resources\WishlistResource;
use App\Models\WishItem;
use App\Models\Wishlist;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

/**
 * Les cadeaux d'une liste d'envies, gérés par la personne fêtée. Chaque action renvoie la liste à jour.
 *
 * Retirer ou renommer un cadeau déjà pris reste possible : l'app prévient avant.
 */
class WishItemController extends Controller
{
    public function store(WishItemRequest $request, Wishlist $wishlist): WishlistResource
    {
        Gate::authorize('update', $wishlist);

        if ($wishlist->items()->count() >= Wishlist::MAX_ITEMS) {
            throw ValidationException::withMessages(['label' => 'Pas plus de '.Wishlist::MAX_ITEMS.' cadeaux.']);
        }

        $wishlist->items()->create([
            ...self::attributes($request->validated()),
            'position' => (int) $wishlist->items()->max('position') + 1,
        ]);

        return $this->view($wishlist);
    }

    public function update(WishItemRequest $request, Wishlist $wishlist, WishItem $item): WishlistResource
    {
        Gate::authorize('update', $wishlist);

        $item->update(self::attributes($request->validated()));

        return $this->view($wishlist);
    }

    public function destroy(Wishlist $wishlist, WishItem $item): WishlistResource
    {
        Gate::authorize('update', $wishlist);

        $item->delete();

        return $this->view($wishlist);
    }

    /**
     * Les champs envoyés par l'app, nettoyés (un lien ou un prix vide efface la valeur).
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public static function attributes(array $data): array
    {
        $attributes = [];
        if (array_key_exists('label', $data)) {
            $attributes['label'] = trim((string) $data['label']);
        }
        if (array_key_exists('url', $data)) {
            $attributes['url'] = trim((string) $data['url']) ?: null;
        }
        if (array_key_exists('price', $data)) {
            $attributes['price'] = $data['price'];
        }

        return $attributes;
    }

    private function view(Wishlist $wishlist): WishlistResource
    {
        return new WishlistResource($wishlist->load(['owner', 'items']));
    }
}
