<?php

namespace App\Policies;

use App\Models\GiftExchange;
use App\Models\User;

/**
 * Seul l'organisateur suit son tirage (qui a vu, qui a écrit ses envies) et peut le supprimer.
 * Même lui ne voit jamais qui offre à qui.
 */
class GiftExchangePolicy
{
    public function view(User $user, GiftExchange $exchange): bool
    {
        return $exchange->user_id === $user->id;
    }

    public function update(User $user, GiftExchange $exchange): bool
    {
        return $exchange->user_id === $user->id;
    }

    public function delete(User $user, GiftExchange $exchange): bool
    {
        return $exchange->user_id === $user->id;
    }
}
