<?php

namespace App\Http\Resources;

use App\Models\User;
use App\Models\WishItem;
use App\Models\Wishlist;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Une liste d'envies vue depuis son lien (kichill.com/l/<code>), sans compte.
 * Comme la personne fêtée, un ami voit ce qui est « pris », pas par qui ; il sait seulement ce qu'il offre lui-même.
 *
 * @mixin Wishlist
 */
class WishlistViewResource extends JsonResource
{
    public function __construct(Wishlist $wishlist, private ?string $token = null, private ?User $viewer = null)
    {
        parent::__construct($wishlist);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            ...WishlistResource::summary($this->resource),
            'isOwner' => $this->resource->isOwnedBy($this->viewer),
            'items' => $this->items->map(fn (WishItem $item): array => [
                ...WishlistResource::item($item),
                'mine' => $item->isReservedBy($this->token, $this->viewer),
            ])->values(),
        ];
    }
}
