<?php

namespace App\Models;

use Database\Factories\PotIdeaFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Une idée de cadeau commun, proposée par l'organisateur. Chacun vote pour l'une d'elles.
 */
#[Fillable(['label'])]
class PotIdea extends Model
{
    /** @use HasFactory<PotIdeaFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'chosen_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Pot, $this>
     */
    public function pot(): BelongsTo
    {
        return $this->belongsTo(Pot::class);
    }

    /**
     * Ceux qui ont voté pour cette idée.
     *
     * @return HasMany<PotContribution, $this>
     */
    public function voters(): HasMany
    {
        return $this->hasMany(PotContribution::class);
    }
}
