<?php

namespace App\Policies;

use App\Models\User;
use App\Models\Wishlist;

/**
 * Seule la personne fêtée gère sa liste. Les amis passent par le lien public (WishlistLinkController).
 */
class WishlistPolicy
{
    public function view(User $user, Wishlist $wishlist): bool
    {
        return $wishlist->isOwnedBy($user);
    }

    public function update(User $user, Wishlist $wishlist): bool
    {
        return $wishlist->isOwnedBy($user);
    }

    public function delete(User $user, Wishlist $wishlist): bool
    {
        return $wishlist->isOwnedBy($user);
    }
}
