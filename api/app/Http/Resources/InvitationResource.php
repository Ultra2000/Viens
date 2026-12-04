<?php

namespace App\Http\Resources;

use App\Http\Controllers\Api\V1\InvitationController;
use App\Models\BringItem;
use App\Models\Guest;
use App\Models\Party;
use App\Models\PartyDateOption;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Une soirée vue par un invité depuis le lien public, sans compte.
 * L'adresse exacte et la cagnotte n'apparaissent qu'après sa réponse.
 *
 * @mixin Party
 */
class InvitationResource extends JsonResource
{
    public function __construct(Party $party, private ?Guest $guest = null)
    {
        parent::__construct($party);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $guest = $this->guest;
        $hasAnswered = $guest?->rsvp !== null;
        $myVotes = $guest?->votes->pluck('id') ?? collect();
        $viewer = $request->user('sanctum');

        return [
            'code' => $this->code,
            'title' => $this->title,
            'color' => $this->color->value,
            'kind' => $this->kind->value,
            'host' => [
                'name' => $this->host->name,
                'initials' => $this->host->initials(),
                'color' => 'lime',
            ],
            'isHost' => $viewer !== null && $viewer->id === $this->user_id,
            'at' => $this->starts_at?->toIso8601String(),
            'dateOptions' => $this->isPoll()
                ? $this->dateOptions->map(fn (PartyDateOption $option): array => [
                    'id' => (string) $option->id,
                    'at' => $option->starts_at->toIso8601String(),
                    'votes' => $option->voters_count,
                    'mine' => $myVotes->contains($option->id),
                ])->values()
                : null,
            'pollRespondents' => $this->isPoll() ? $this->pollRespondents() : null,
            'place' => $this->place,
            'city' => $this->city,
            'address' => $hasAnswered ? $this->address : null,
            'description' => $this->description,
            'messages' => PartyMessageResource::collection($this->messages),
            'bringEnabled' => $this->bring_enabled,
            'items' => $this->items->map(fn (BringItem $item): BringItemResource => new BringItemResource($item, $guest))->values(),
            'kittyEnabled' => $this->kitty_enabled,
            'kittyUrl' => $hasAnswered ? $this->kitty_url : null,
            'maxPlusOnes' => $this->max_plus_ones,
            'counts' => $this->rsvpCounts(),
            'photos' => $this->photoStats(),
            // Avec le mode surprise, seulement pour le lien des complices (clé dans X-Gift-Key).
            'gift' => $this->giftVisibleWith($request->header(InvitationController::GIFT_KEY_HEADER))
                ? new PartyGiftResource($this->resource, false, $guest)
                : null,
            'me' => $guest ? [
                'name' => $guest->name,
                'rsvp' => $guest->rsvp?->value,
                'bring' => $guest->bringSummary(),
                'plusOnes' => $guest->plus_ones,
                'plusOneNames' => $guest->plus_one_names ?? [],
                'email' => $guest->email,
            ] : null,
        ];
    }
}
