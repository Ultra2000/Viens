<?php

namespace App\Models;

use Database\Factories\PartyDateOptionFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

/**
 * Une date proposée au sondage d'une soirée.
 */
#[Fillable(['starts_at'])]
class PartyDateOption extends Model
{
    /** @use HasFactory<PartyDateOptionFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'starts_at' => 'datetime',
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
     * @return BelongsToMany<Guest, $this>
     */
    public function voters(): BelongsToMany
    {
        return $this->belongsToMany(Guest::class, 'date_votes');
    }
}
