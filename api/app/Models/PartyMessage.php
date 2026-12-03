<?php

namespace App\Models;

use Database\Factories\PartyMessageFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Un message de l'organisateur à tous ses invités, affiché sur la page d'invitation.
 * Visible par toute personne qui a le lien, même avant de répondre.
 */
#[Fillable(['body'])]
class PartyMessage extends Model
{
    /** @use HasFactory<PartyMessageFactory> */
    use HasFactory;

    /** Nombre de messages renvoyés avec une soirée (les plus récents). */
    public const SHOWN = 5;

    /**
     * @return BelongsTo<Party, $this>
     */
    public function party(): BelongsTo
    {
        return $this->belongsTo(Party::class);
    }
}
