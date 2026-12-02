<?php

namespace App\Models;

use Database\Factories\BringItemFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Une ligne de « qui ramène quoi ». Prise quand guest_id est rempli.
 */
#[Fillable(['label', 'position'])]
class BringItem extends Model
{
    /** @use HasFactory<BringItemFactory> */
    use HasFactory;

    /**
     * @return BelongsTo<Party, $this>
     */
    public function party(): BelongsTo
    {
        return $this->belongsTo(Party::class);
    }

    /**
     * @return BelongsTo<Guest, $this>
     */
    public function guest(): BelongsTo
    {
        return $this->belongsTo(Guest::class);
    }
}
