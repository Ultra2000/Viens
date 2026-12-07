<?php

namespace App\Policies;

use App\Models\Pot;
use App\Models\User;

/**
 * Seul l'organisateur gère son cadeau commun. Les autres passent par le lien public (PotLinkController).
 */
class PotPolicy
{
    public function view(User $user, Pot $pot): bool
    {
        return $pot->isOwnedBy($user);
    }

    public function update(User $user, Pot $pot): bool
    {
        return $pot->isOwnedBy($user);
    }

    public function delete(User $user, Pot $pot): bool
    {
        return $pot->isOwnedBy($user);
    }
}
