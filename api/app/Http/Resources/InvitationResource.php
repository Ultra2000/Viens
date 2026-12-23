<?php

namespace App\Http\Resources;

use App\Enums\Rsvp;
use App\Http\Controllers\Api\V1\InvitationController;
use App\Models\BringItem;
use App\Models\Guest;
use App\Models\Party;
use App\Models\PartyDateOption;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Str;

/**
 * Une soirée vue par un invité depuis le lien public, sans compte.
 * L'adresse exacte et la cagnotte n'apparaissent qu'à ceux qui viennent ou hésitent
 * (et, si l'organisateur valide les réponses, après sa validation).
 *
 * @mixin Party
 */
class InvitationResource extends JsonResource
{
    private const COMING_SHOWN = 4;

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
        $canSeeAddress = $this->addressVisibleTo($guest);
        $myVotes = $guest?->votes->pluck('id') ?? collect();
        $viewer = $request->user('sanctum');

        return [
            'code' => $this->link,
            'title' => $this->title,
            'color' => $this->color->value,
            'kind' => $this->kind->value,
            'cover' => $this->coverUrl(),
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
            'address' => $canSeeAddress ? $this->address : null,
            'addressApproval' => $this->address_approval,
            // Il vient ou hésite, mais l'organisateur n'a pas encore validé sa réponse.
            'addressPending' => ! $canSeeAddress && $this->address_approval && in_array($guest?->rsvp, [Rsvp::Yes, Rsvp::Maybe], true),
            'description' => $this->description,
            'messages' => PartyMessageResource::collection($this->messages),
            'bringEnabled' => $this->bring_enabled,
            'items' => $this->items->map(fn (BringItem $item): BringItemResource => new BringItemResource($item, $guest))->values(),
            'kittyEnabled' => $this->kitty_enabled,
            'kittyUrl' => $canSeeAddress && $this->kitty_enabled ? $this->kitty_url : null,
            'kittyPhone' => $canSeeAddress && $this->kitty_enabled ? $this->kitty_phone : null,
            'kittyNetwork' => $canSeeAddress && $this->kitty_enabled ? $this->kitty_network : null,
            'maxPlusOnes' => $this->max_plus_ones,
            'counts' => $this->rsvpCounts(),
            'coming' => $this->coming(),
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

    /**
     * Les pastilles de quelques personnes qui viennent. Le lien circule : une lettre par mot, jamais le prénom.
     *
     * @return list<array{initials: string, color: ?string}>
     */
    private function coming(): array
    {
        return $this->guests
            ->filter(fn (Guest $guest): bool => $guest->rsvp === Rsvp::Yes)
            ->take(self::COMING_SHOWN)
            ->map(fn (Guest $guest): array => [
                'initials' => Str::of($guest->name)->squish()->explode(' ')->take(2)
                    ->map(fn (string $word): string => mb_strtoupper(mb_substr($word, 0, 1)))->implode(''),
                'color' => $guest->color,
            ])
            ->values()
            ->all();
    }
}
