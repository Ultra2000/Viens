<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Un invité (guest_id) ne veut plus voir les messages et les photos d'un autre. L'autre n'en sait rien.
 */
#[Fillable(['guest_id', 'muted_guest_id'])]
class GuestMute extends Model
{
    /**
     * @return BelongsTo<Guest, $this>
     */
    public function mutedGuest(): BelongsTo
    {
        return $this->belongsTo(Guest::class, 'muted_guest_id');
    }
}
