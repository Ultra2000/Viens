<?php

namespace App\Models;

use App\Enums\Currency;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

/**
 * Un organisateur. Il commence sans e-mail (compte « appareil »)
 * et peut en ajouter un par lien magique pour retrouver ses soirées.
 */
#[Fillable(['name', 'email', 'currency'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'terms_accepted_at' => 'datetime',
            'suspended_at' => 'datetime',
            'password' => 'hashed',
            'currency' => Currency::class,
        ];
    }

    /**
     * Les téléphones où il reçoit les notifications.
     *
     * @return HasMany<PushToken, $this>
     */
    public function pushTokens(): HasMany
    {
        return $this->hasMany(PushToken::class);
    }

    /**
     * Les soirées que l'utilisateur organise.
     *
     * @return HasMany<Party, $this>
     */
    public function parties(): HasMany
    {
        return $this->hasMany(Party::class);
    }

    /**
     * Ses réponses aux soirées des autres (quand il a répondu connecté).
     *
     * @return HasMany<Guest, $this>
     */
    public function guestEntries(): HasMany
    {
        return $this->hasMany(Guest::class);
    }

    /**
     * Les tirages de cadeaux qu'il organise.
     *
     * @return HasMany<GiftExchange, $this>
     */
    public function giftExchanges(): HasMany
    {
        return $this->hasMany(GiftExchange::class);
    }

    /**
     * Ses listes d'envies.
     *
     * @return HasMany<Wishlist, $this>
     */
    public function wishlists(): HasMany
    {
        return $this->hasMany(Wishlist::class);
    }

    /**
     * Ses cadeaux communs sans soirée.
     *
     * @return HasMany<Pot, $this>
     */
    public function pots(): HasMany
    {
        return $this->hasMany(Pot::class);
    }

    /**
     * Un compte « appareil » dont on s'est déconnecté : sans e-mail ni connexion, plus personne ne peut y revenir.
     */
    public function isAbandoned(): bool
    {
        return $this->email === null && $this->tokens()->doesntExist();
    }

    /** Exclu par l'éditeur : déconnecté partout, il ne peut plus se reconnecter, et ce qu'il organise ne s'ouvre plus. */
    public function suspend(): void
    {
        $this->forceFill(['suspended_at' => now()])->save();
        $this->tokens()->delete();
        $this->pushTokens()->delete();
    }

    public function isSuspended(): bool
    {
        return $this->suspended_at !== null;
    }

    public function initials(): string
    {
        $parts = preg_split('/\s+/', trim($this->name)) ?: [];
        $letters = count($parts) > 1
            ? mb_substr($parts[0], 0, 1).mb_substr($parts[1], 0, 1)
            : mb_substr($this->name, 0, 2);

        return mb_strtoupper($letters);
    }
}
