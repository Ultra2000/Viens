<?php

namespace App\Policies;

use App\Models\Party;
use App\Models\User;

/**
 * Seul l'organisateur voit le détail de sa soirée (adresse, invités) et peut la modifier.
 * Les invités passent par le lien public (InvitationController).
 */
class PartyPolicy
{
    public function view(User $user, Party $party): bool
    {
        return $party->user_id === $user->id;
    }

    public function update(User $user, Party $party): bool
    {
        return $party->user_id === $user->id;
    }

    public function delete(User $user, Party $party): bool
    {
        return $party->user_id === $user->id;
    }
}
