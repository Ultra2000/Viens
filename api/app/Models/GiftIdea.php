<?php

namespace App\Models;

use Database\Factories\GiftIdeaFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Une idée de cadeau commun, proposée par l'organisateur. Les invités votent pour l'une d'elles.
 */
#[Fillable(['label'])]
class GiftIdea extends Model
{
    /** @use HasFactory<GiftIdeaFactory> */
    use HasFactory;

    public const MAX_PER_PARTY = 10;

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
     * @return BelongsTo<Party, $this>
     */
    public function party(): BelongsTo
    {
        return $this->belongsTo(Party::class);
    }

    /**
     * Les invités qui ont voté pour cette idée.
     *
     * @return HasMany<Guest, $this>
     */
    public function voters(): HasMany
    {
        return $this->hasMany(Guest::class);
    }
}
