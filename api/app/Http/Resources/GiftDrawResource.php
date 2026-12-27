<?php

namespace App\Http\Resources;

use App\Models\GiftExchange;
use App\Models\GiftParticipant;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Un tirage vu depuis le lien de groupe (kichill.com/t/<code>), sans compte.
 * La personne qui regarde ne voit que son propre tirage, et seulement après l'avoir ouvert.
 *
 * @mixin GiftExchange
 */
class GiftDrawResource extends JsonResource
{
    public function __construct(GiftExchange $exchange, private ?GiftParticipant $me = null)
    {
        parent::__construct($exchange);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $me = $this->me;
        $recipient = $me?->revealed_at ? $me->recipient : null;

        return [
            ...GiftExchangeResource::summary($this->resource),
            'participants' => $this->participants->map(fn (GiftParticipant $p): array => [
                'id' => (string) $p->id,
                'name' => $p->name,
                'initials' => $p->initials(),
                'color' => $p->color,
                'claimed' => $p->isClaimed(),
            ])->values(),
            'me' => $me ? [
                'id' => (string) $me->id,
                'name' => $me->name,
                'initials' => $me->initials(),
                'color' => $me->color,
                'wishes' => $me->wishList(),
                'revealed' => $me->revealed_at !== null,
                'recipient' => $recipient ? [
                    'name' => $recipient->name,
                    'initials' => $recipient->initials(),
                    'color' => $recipient->color,
                    'wishes' => $recipient->wishList(),
                ] : null,
            ] : null,
        ];
    }
}
