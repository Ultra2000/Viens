<?php

namespace App\Http\Resources;

use App\Models\Pot;
use App\Models\PotContribution;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Un cadeau commun vu depuis son lien (kichill.com/k/<code>), sans compte.
 * On voit la cagnotte, les idées et les votes, les prénoms de ceux qui participent, pas leurs montants.
 * Le lien de paiement et le numéro n'apparaissent qu'une fois qu'on a rejoint.
 *
 * @mixin Pot
 */
class PotViewResource extends JsonResource
{
    public function __construct(Pot $pot, private ?PotContribution $me = null, private ?User $viewer = null)
    {
        parent::__construct($pot);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $me = $this->me;
        $canPay = $me || $this->resource->isOwnedBy($this->viewer);

        return [
            ...PotResource::summary($this->resource),
            'isOwner' => $this->resource->isOwnedBy($this->viewer),
            'url' => $canPay ? $this->url : null,
            'payPhone' => $canPay ? $this->pay_phone : null,
            'payNetwork' => $canPay ? $this->pay_network : null,
            'ideas' => array_map(fn (array $idea): array => [
                ...$idea,
                'mine' => $me !== null && (string) $me->pot_idea_id === $idea['id'],
            ], PotResource::ideas($this->resource)),
            'names' => $this->contributions
                ->filter(fn (PotContribution $c): bool => $c->amount > 0)
                ->map(fn (PotContribution $c): array => ['name' => $c->name, 'initials' => $c->initials(), 'color' => $c->color])
                ->values(),
            'me' => $me ? [
                'name' => $me->name,
                'ideaId' => $me->pot_idea_id ? (string) $me->pot_idea_id : null,
                'amount' => $me->amount,
            ] : null,
        ];
    }
}
