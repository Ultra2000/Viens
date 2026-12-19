<?php

namespace App\Http\Resources;

use App\Models\Guest;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Un invité, tel que l'organisateur le voit dans sa liste.
 *
 * @mixin Guest
 */
class GuestResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'name' => $this->name,
            'initials' => $this->initials(),
            'color' => $this->color,
            'rsvp' => $this->rsvp?->value,
            'plusOnes' => $this->plus_ones,
            'plusOneNames' => $this->plus_one_names ?? [],
            // Dates cochées au sondage ; 0 sans réponse (rsvp nul) : aucune date ne lui va.
            'dateVotes' => $this->whenLoaded('votes', fn (): int => $this->votes->count()),
            'note' => $this->note,
            'approved' => $this->approved_at !== null,
            'bring' => $this->whenLoaded('claims', fn (): ?string => $this->bringSummary()),
            'giftAmount' => $this->gift_amount,
            'respondedAt' => $this->updated_at?->toIso8601String(),
        ];
    }
}
