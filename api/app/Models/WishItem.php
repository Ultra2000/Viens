<?php

namespace App\Models;

use Database\Factories\WishItemFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

/**
 * Un cadeau de la liste d'envies. Un seul ami peut le réserver à la fois.
 */
#[Fillable(['label', 'url', 'price', 'position'])]
#[Hidden(['reserver_token_hash', 'reserver_user_id'])]
class WishItem extends Model
{
    /** @use HasFactory<WishItemFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'price' => 'integer',
            'reserved_at' => 'datetime',
        ];
    }

    public function isTaken(): bool
    {
        return $this->reserved_at !== null;
    }

    /**
     * Réservé par la personne qui regarde : son appareil (jeton) ou son compte.
     */
    public function isReservedBy(?string $token, ?User $user): bool
    {
        if (! $this->isTaken()) {
            return false;
        }

        if ($token && $this->reserver_token_hash && hash_equals($this->reserver_token_hash, self::hashToken($token))) {
            return true;
        }

        return $user !== null && $this->reserver_user_id === $user->id;
    }

    public function reserveFor(string $token, ?User $user): void
    {
        $this->reserver_token_hash = self::hashToken($token);
        $this->reserver_user_id = $user?->id;
        $this->reserved_at = now();
    }

    public function release(): void
    {
        $this->reserver_token_hash = null;
        $this->reserver_user_id = null;
        $this->reserved_at = null;
    }

    public static function hashToken(string $token): string
    {
        return hash('sha256', $token);
    }

    /** Jeton remis à l'appareil d'un ami à sa première réservation. */
    public static function newToken(): string
    {
        return Str::random(48);
    }

    /**
     * @return BelongsTo<Wishlist, $this>
     */
    public function wishlist(): BelongsTo
    {
        return $this->belongsTo(Wishlist::class);
    }
}
