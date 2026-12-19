<?php

namespace App\Http\Resources;

use App\Models\Pot;
use App\Models\PotContribution;
use App\Models\PotIdea;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Un cadeau commun sans soirée, vu par son organisateur : tout, y compris qui met combien.
 * Le format suit le type Pot de l'app (src/data/types.ts).
 *
 * @mixin Pot
 */
class PotResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            ...self::summary($this->resource),
            'id' => $this->id,
            'url' => $this->url,
            'payPhone' => $this->pay_phone,
            'payNetwork' => $this->pay_network,
            'shareUrl' => $this->shareUrl(),
            'ideas' => self::ideas($this->resource),
            'participants' => $this->contributions->map(fn (PotContribution $c): array => [
                'id' => (string) $c->id,
                'name' => $c->name,
                'initials' => $c->initials(),
                'color' => $c->color,
                'amount' => $c->amount,
                'idea' => $c->idea?->label,
            ])->values(),
        ];
    }

    /**
     * Ce que l'organisateur et les participants voient tous.
     *
     * @return array<string, mixed>
     */
    public static function summary(Pot $pot): array
    {
        $paying = $pot->contributions->filter(fn (PotContribution $c): bool => $c->amount > 0);

        return [
            'code' => $pot->code,
            'title' => $pot->title,
            'for' => $pot->for_name,
            'occasion' => $pot->occasion->value,
            'color' => $pot->color->value,
            'goal' => $pot->goal,
            'currency' => $pot->currency->value,
            'deadlineOn' => $pot->deadline_on?->toDateString(),
            'note' => $pot->note,
            'raised' => (int) $paying->sum('amount'),
            'contributors' => $paying->count(),
            'chosenIdeaId' => $pot->chosenIdea() ? (string) $pot->chosenIdea()->id : null,
            'owner' => [
                'name' => $pot->owner->name,
                'initials' => $pot->owner->initials(),
                'color' => $pot->color->value,
            ],
        ];
    }

    /**
     * @return list<array{id: string, label: string, votes: int}>
     */
    public static function ideas(Pot $pot): array
    {
        return $pot->ideas->map(fn (PotIdea $idea): array => [
            'id' => (string) $idea->id,
            'label' => $idea->label,
            'votes' => $idea->voters_count ?? $idea->voters()->count(),
        ])->values()->all();
    }
}
