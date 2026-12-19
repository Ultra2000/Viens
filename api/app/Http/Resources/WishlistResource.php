<?php

namespace App\Http\Resources;

use App\Models\WishItem;
use App\Models\Wishlist;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Une liste d'envies vue par la personne fêtée. Un cadeau réservé est « pris », sans jamais dire par qui.
 * Le format suit le type Wishlist de l'app (src/data/types.ts).
 *
 * @mixin Wishlist
 */
class WishlistResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            ...self::summary($this->resource),
            'id' => $this->id,
            'shareUrl' => $this->shareUrl(),
            'items' => $this->items->map(fn (WishItem $item): array => self::item($item))->values(),
        ];
    }

    /**
     * Ce que la personne fêtée et ses amis voient tous les deux.
     *
     * @return array<string, mixed>
     */
    public static function summary(Wishlist $wishlist): array
    {
        return [
            'code' => $wishlist->code,
            'title' => $wishlist->title,
            'occasion' => $wishlist->occasion->value,
            'color' => $wishlist->color->value,
            'occasionOn' => $wishlist->occasion_on?->toDateString(),
            'note' => $wishlist->note,
            'currency' => $wishlist->currency->value,
            'owner' => [
                'name' => $wishlist->owner->name,
                'initials' => $wishlist->owner->initials(),
                'color' => $wishlist->color->value,
            ],
        ];
    }

    /**
     * @return array{id: string, label: string, url: string|null, price: int|null, taken: bool}
     */
    public static function item(WishItem $item): array
    {
        return [
            'id' => (string) $item->id,
            'label' => $item->label,
            'url' => $item->url,
            'price' => $item->price,
            'taken' => $item->isTaken(),
        ];
    }
}
