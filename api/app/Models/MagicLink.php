<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

/**
 * Lien de connexion à usage unique envoyé par e-mail.
 */
#[Fillable(['email', 'user_id', 'expires_at'])]
#[Hidden(['token_hash'])]
class MagicLink extends Model
{
    /** Durée de validité d'un lien. */
    public const LIFETIME_MINUTES = 30;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'expires_at' => 'datetime',
            'used_at' => 'datetime',
        ];
    }

    /**
     * Crée un lien pour cet e-mail et renvoie le jeton en clair (envoyé par e-mail uniquement).
     */
    public static function issue(string $email, ?User $deviceUser): string
    {
        $token = Str::random(64);

        $link = new self([
            'email' => $email,
            'user_id' => $deviceUser?->id,
            'expires_at' => now()->addMinutes(self::LIFETIME_MINUTES),
        ]);
        $link->token_hash = hash('sha256', $token);
        $link->save();

        return $token;
    }

    /**
     * Retrouve un lien encore valide à partir du jeton reçu.
     */
    public static function findValid(string $token): ?self
    {
        return self::where('token_hash', hash('sha256', $token))
            ->whereNull('used_at')
            ->where('expires_at', '>', now())
            ->first();
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
