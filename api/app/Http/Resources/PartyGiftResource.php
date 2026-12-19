<?php

namespace App\Http\Resources;

use App\Models\GiftIdea;
use App\Models\Guest;
use App\Models\Party;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Le cadeau commun d'une soirée.
 * L'organisateur voit les réglages et le lien des complices ; un invité voit son vote et sa participation.
 * Les montants sont déclarés par les invités : Kichill ne touche jamais à l'argent.
 *
 * @mixin Party
 */
class PartyGiftResource extends JsonResource
{
    public function __construct(Party $party, private bool $forHost, private ?Guest $guest = null)
    {
        parent::__construct($party);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $guest = $this->guest;
        $canPay = $this->forHost || $guest;
        $contributions = $this->guests->filter(fn (Guest $g): bool => $g->gift_amount > 0);
        $chosen = $this->giftIdeas->first(fn (GiftIdea $idea): bool => $idea->chosen_at !== null);

        return [
            'enabled' => $this->gift_enabled,
            'for' => $this->gift_for,
            'goal' => $this->gift_goal,
            'currency' => $this->gift_currency->value,
            'surprise' => $this->gift_surprise,
            // Le lien de paiement et le numéro : à l'invité seulement une fois qu'il est reconnu.
            'url' => $canPay ? $this->gift_url : null,
            'payPhone' => $canPay ? $this->gift_phone : null,
            'payNetwork' => $canPay ? $this->gift_network : null,
            'raised' => (int) $contributions->sum('gift_amount'),
            'contributors' => $contributions->count(),
            'chosenIdeaId' => $chosen ? (string) $chosen->id : null,
            'ideas' => $this->giftIdeas->map(fn (GiftIdea $idea): array => [
                'id' => (string) $idea->id,
                'label' => $idea->label,
                'votes' => $idea->voters_count ?? $idea->voters()->count(),
                'mine' => $guest !== null && $guest->gift_idea_id === $idea->id,
            ])->values(),
            'accompliceUrl' => $this->when($this->forHost, fn () => $this->giftShareUrl()),
            'me' => $this->when(! $this->forHost, fn () => $guest ? [
                'ideaId' => $guest->gift_idea_id ? (string) $guest->gift_idea_id : null,
                'amount' => $guest->gift_amount,
            ] : null),
        ];
    }
}
