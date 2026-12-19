<?php

namespace App\Models;

use App\Enums\Currency;
use App\Enums\PosterColor;
use App\Enums\PotOccasion;
use App\Models\Concerns\HasShareLink;
use Database\Factories\PotFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Un cadeau commun sans soirée : un pot de départ, une naissance, l'anniversaire d'un ami…
 * L'organisateur partage le lien ; chacun donne son prénom, vote pour une idée et dit combien il met.
 *
 * Kichill ne touche jamais à l'argent : les montants sont déclarés, on paie l'organisateur par son lien.
 */
#[Fillable(['title', 'for_name', 'occasion', 'color', 'goal', 'currency', 'url', 'pay_phone', 'pay_network', 'deadline_on', 'note'])]
class Pot extends Model
{
    /** @use HasFactory<PotFactory> */
    use HasFactory, HasUlids;

    use HasShareLink;

    public const MAX_IDEAS = 10;

    /**
     * Valeur par défaut, comme en base.
     *
     * @var array<string, mixed>
     */
    protected $attributes = ['currency' => 'EUR'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'color' => PosterColor::class,
            'occasion' => PotOccasion::class,
            'goal' => 'integer',
            'currency' => Currency::class,
            'deadline_on' => 'date',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /**
     * Les idées, dans l'ordre où elles ont été proposées.
     *
     * @return HasMany<PotIdea, $this>
     */
    public function ideas(): HasMany
    {
        return $this->hasMany(PotIdea::class)->orderBy('id');
    }

    /**
     * Ceux qui ont rejoint le cadeau (avec ou sans montant), dans l'ordre d'arrivée.
     *
     * @return HasMany<PotContribution, $this>
     */
    public function contributions(): HasMany
    {
        return $this->hasMany(PotContribution::class)->orderBy('id');
    }

    public function chosenIdea(): ?PotIdea
    {
        return $this->ideas->first(fn (PotIdea $idea): bool => $idea->chosen_at !== null);
    }

    /**
     * Charge tout ce que les écrans affichent, avec le nombre de votes par idée.
     */
    public function loadDetails(): static
    {
        return $this->load(['owner', 'ideas' => fn ($q) => $q->withCount('voters'), 'contributions.idea']);
    }

    public function shareUrl(): string
    {
        return config('app.pot_share_url').$this->code;
    }

    public function isOwnedBy(?User $user): bool
    {
        return $user !== null && $user->id === $this->user_id;
    }
}
