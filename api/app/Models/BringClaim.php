<?php

namespace App\Models;

use Database\Factories\BringClaimFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Ce qu'un invité réserve sur une ligne de « qui ramène quoi » : 2 bouteilles sur 6, par exemple.
 */
#[Fillable(['guest_id', 'quantity'])]
class BringClaim extends Model
{
    /** @use HasFactory<BringClaimFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'quantity' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<BringItem, $this>
     */
    public function item(): BelongsTo
    {
        return $this->belongsTo(BringItem::class, 'bring_item_id');
    }

    /**
     * @return BelongsTo<Guest, $this>
     */
    public function guest(): BelongsTo
    {
        return $this->belongsTo(Guest::class);
    }
}
