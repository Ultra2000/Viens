<?php

namespace App\Http\Resources;

use App\Models\BringItem;
use App\Models\Guest;
use App\Models\Party;
use App\Models\PartyBlock;
use App\Models\PartyDateOption;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Une soirée vue depuis « Mes soirées ».
 * L'organisateur voit tout ; un invité connecté ne voit que sa propre réponse.
 * Le format suit le type Party de l'app (src/data/types.ts).
 *
 * @mixin Party
 */
class PartyResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $user = $request->user();
        $isHost = $user !== null && $this->user_id === $user->id;
        $myEntry = $isHost ? null : $this->guests->first(fn (Guest $guest): bool => $guest->user_id === $user?->id);

        return [
            'id' => $this->id,
            // L'identifiant du lien d'invitation (long, impossible à deviner).
            'code' => $this->link,
            // Le code court à dire à voix haute : pour l'organisateur seulement, null s'il est coupé.
            'shortCode' => $isHost ? $this->code : null,
            'shareUrl' => $this->shareUrl(),
            'title' => $this->title,
            'color' => $this->color->value,
            'kind' => $this->kind->value,
            'cover' => $this->cover(),
            'host' => [
                'name' => $this->host->name,
                'initials' => $this->host->initials(),
                'color' => 'lime',
            ],
            'isHost' => $isHost,
            'me' => $myEntry ? [
                'rsvp' => $myEntry->rsvp?->value,
                'bring' => $myEntry->bringSummary(),
            ] : null,
            'at' => $this->starts_at?->toIso8601String(),
            'dateOptions' => $this->isPoll()
                ? $this->dateOptions->map(fn (PartyDateOption $option): array => [
                    'id' => (string) $option->id,
                    'at' => $option->starts_at->toIso8601String(),
                    'votes' => $option->voters_count,
                ])->values()
                : null,
            'pollRespondents' => $this->isPoll() ? $this->pollRespondents() : null,
            'place' => $this->place,
            'city' => $this->city,
            'address' => $isHost || $this->addressVisibleTo($myEntry) ? $this->address : null,
            'addressApproval' => $this->address_approval,
            'description' => $this->description,
            'messages' => PartyMessageResource::collection($this->messages),
            'bringEnabled' => $this->bring_enabled,
            'items' => $this->items->map(fn (BringItem $item): BringItemResource => new BringItemResource($item, $myEntry))->values(),
            'kittyEnabled' => $this->kitty_enabled,
            'kittyUrl' => $isHost || $this->addressVisibleTo($myEntry) ? $this->kitty_url : null,
            'kittyPhone' => $isHost || $this->addressVisibleTo($myEntry) ? $this->kitty_phone : null,
            'kittyNetwork' => $isHost || $this->addressVisibleTo($myEntry) ? $this->kitty_network : null,
            'maxPlusOnes' => $this->max_plus_ones,
            'counts' => $this->rsvpCounts(),
            'photos' => $this->photoStats(),
            // Le cadeau commun n'est visible ici que par l'organisateur (les invités passent par le lien).
            'gift' => $isHost ? new PartyGiftResource($this->resource, true) : null,
            'guests' => $isHost ? GuestResource::collection($this->guests) : [],
            'blocked' => $isHost ? $this->blocks->map(fn (PartyBlock $block): array => ['id' => (string) $block->id, 'name' => $block->name])->values() : [],
        ];
    }
}
