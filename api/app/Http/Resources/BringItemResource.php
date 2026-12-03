<?php

namespace App\Http\Resources;

use App\Models\BringClaim;
use App\Models\BringItem;
use App\Models\Guest;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Une ligne de « qui ramène quoi », avec ce qui est déjà réservé et par qui.
 * $viewer : l'invité qui regarde (pour « mine » et ce qu'il peut encore prendre).
 *
 * @mixin BringItem
 */
class BringItemResource extends JsonResource
{
    public function __construct(BringItem $item, private ?Guest $viewer = null)
    {
        parent::__construct($item);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $viewer = $this->viewer;
        $mine = $viewer ? (int) $this->claims->where('guest_id', $viewer->id)->sum('quantity') : 0;

        return [
            'id' => (string) $this->id,
            'label' => $this->label,
            'quantity' => $this->quantity,
            'reserved' => $this->reserved(),
            'complete' => $this->isComplete(),
            // Proposé par un invité plutôt que demandé par l'organisateur.
            'proposedBy' => $this->addedBy?->name,
            'takers' => $this->claims->map(fn (BringClaim $claim): array => [
                'name' => $claim->guest->name,
                'initials' => $claim->guest->initials(),
                'color' => $claim->guest->color,
                'quantity' => $claim->quantity,
                'mine' => $viewer !== null && $claim->guest_id === $viewer->id,
            ])->values(),
            'mine' => $mine,
            // Le plus que l'invité qui regarde peut réserver (sa contribution comprise).
            'available' => $viewer && $this->isProposedBy($viewer)
                ? BringItem::MAX_QUANTITY
                : $this->remainingFor($viewer),
        ];
    }
}
