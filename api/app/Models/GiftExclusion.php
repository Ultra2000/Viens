<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Deux participants qui ne doivent pas se tirer entre eux, dans un sens comme dans l'autre.
 */
class GiftExclusion extends Model
{
    public $timestamps = false;

    protected $guarded = [];

    /**
     * @return BelongsTo<GiftExchange, $this>
     */
    public function exchange(): BelongsTo
    {
        return $this->belongsTo(GiftExchange::class, 'gift_exchange_id');
    }
}
