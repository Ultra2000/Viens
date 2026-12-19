<?php

namespace App\Http\Resources;

use App\Models\GiftExchange;
use App\Models\GiftParticipant;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Un tirage vu par son organisateur (écran « Suivi »).
 * Ne contient JAMAIS qui offre à qui : seulement qui a ouvert son tirage et écrit ses envies.
 * Le format suit le type GiftExchange de l'app (src/data/types.ts).
 *
 * @mixin GiftExchange
 */
class GiftExchangeResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $names = $this->participants->pluck('name', 'id');

        return [
            ...self::summary($this->resource),
            'id' => $this->id,
            'shareUrl' => $this->shareUrl(),
            'participants' => $this->participants->map(fn (GiftParticipant $p): array => [
                'id' => (string) $p->id,
                'name' => $p->name,
                'initials' => $p->initials(),
                'color' => $p->color,
                'isHost' => $p->user_id !== null && $p->user_id === $this->user_id,
                'claimed' => $p->isClaimed(),
                // Son lien à lui : le plus sûr, personne d'autre ne peut prendre son prénom.
                'personalUrl' => $p->personalUrl($this->resource),
                'revealed' => $p->revealed_at !== null,
                'wishesCount' => count($p->wishList()),
            ])->values(),
            'exclusions' => $this->exclusions
                ->map(fn ($e): array => [$names[$e->first_id] ?? '', $names[$e->second_id] ?? ''])
                ->values(),
        ];
    }

    /**
     * Ce que l'organisateur et les participants voient tous les deux.
     *
     * @return array<string, mixed>
     */
    public static function summary(GiftExchange $exchange): array
    {
        return [
            'code' => $exchange->code,
            'title' => $exchange->title,
            'theme' => $exchange->theme->value,
            'budget' => $exchange->budget,
            'currency' => $exchange->currency->value,
            'exchangeAt' => $exchange->exchangeDate()?->toIso8601String(),
            'party' => $exchange->party ? [
                'title' => $exchange->party->title,
                'place' => $exchange->party->place,
                'city' => $exchange->party->city,
            ] : null,
            'host' => [
                'name' => $exchange->host->name,
                'initials' => $exchange->host->initials(),
                'color' => 'lime',
            ],
        ];
    }
}
