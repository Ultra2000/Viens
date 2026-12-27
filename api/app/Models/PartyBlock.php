<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/**
 * Une personne bloquée d'une soirée par l'organisateur : reconnue à son jeton d'invité ou à son compte.
 * Avec le lien et un autre appareil, sans compte, elle peut revenir sous un autre nom.
 */
#[Fillable(['user_id', 'name', 'token_hash'])]
#[Hidden(['token_hash'])]
class PartyBlock extends Model
{
    /** Celui qui fait la requête est-il bloqué de cette soirée, ou exclu de l'app ? */
    public static function concerns(Party $party, Request $request): bool
    {
        $token = $request->header('X-Guest-Token');
        $userId = $request->user('sanctum')?->id;

        if ((! $token && ! $userId) || $userId === $party->user_id) {
            return false;
        }

        // Exclu par l'éditeur : son compte est fermé, mais son téléphone garde le jeton de sa réponse.
        if ($token && $party->guests()->where('token_hash', hash('sha256', $token))->whereHas('user', fn ($query) => $query->whereNotNull('suspended_at'))->exists()) {
            return true;
        }

        return $party->blocks()
            ->where(fn ($query) => $query
                ->when($token, fn ($query) => $query->orWhere('token_hash', hash('sha256', $token)))
                ->when($userId, fn ($query) => $query->orWhere('user_id', $userId)))
            ->exists();
    }
}
