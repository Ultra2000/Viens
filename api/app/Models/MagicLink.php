<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

/**
 * Une demande de connexion par e-mail : un lien à usage unique, et un code à taper dans l'app.
 *
 * Le lien prouve seulement que l'adresse est à soi. Le code, lui, ne marche que sur l'appareil
 * qui l'a demandé : c'est ce qui permet de rattacher ce que cet appareil a déjà fait. Sans cela,
 * n'importe qui pourrait demander un lien pour l'adresse d'un autre et garder l'accès à son compte.
 */
#[Fillable(['email', 'user_id', 'expires_at'])]
#[Hidden(['token_hash', 'code_hash'])]
class MagicLink extends Model
{
    /** Durée de validité d'un lien. */
    public const LIFETIME_MINUTES = 30;

    /** Chiffres du code. */
    public const CODE_LENGTH = 8;

    /** Essais ratés avant que le code ne marche plus. */
    public const MAX_ATTEMPTS = 5;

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
     * Crée une demande pour cet e-mail et renvoie le jeton du lien et le code en clair (envoyés par e-mail uniquement).
     *
     * @return array{token: string, code: string}
     */
    public static function issue(string $email, ?User $deviceUser): array
    {
        // Les demandes périmées ne sont pas gardées : elles contiennent des adresses.
        self::where('expires_at', '<', now())->delete();

        $token = Str::random(64);
        $code = str_pad((string) random_int(0, 10 ** self::CODE_LENGTH - 1), self::CODE_LENGTH, '0', STR_PAD_LEFT);

        $link = new self([
            'email' => $email,
            'user_id' => $deviceUser?->id,
            'expires_at' => now()->addMinutes(self::LIFETIME_MINUTES),
        ]);
        $link->token_hash = hash('sha256', $token);
        $link->code_hash = self::hashCode($code);
        $link->save();

        return ['token' => $token, 'code' => $code];
    }

    /**
     * Retrouve un lien encore valide à partir du jeton reçu. À appeler dans une transaction : il ne sert qu'une fois.
     */
    public static function findValid(string $token): ?self
    {
        return self::where('token_hash', hash('sha256', $token))
            ->whereNull('used_at')
            ->where('expires_at', '>', now())
            ->lockForUpdate()
            ->first();
    }

    /**
     * Retrouve la demande faite par cet appareil (ou sans compte) pour cet e-mail, à partir du code tapé.
     * Un code faux compte comme un essai sur toutes ses demandes en cours. À appeler dans une transaction.
     */
    public static function findByCode(string $email, string $code, ?User $deviceUser): ?self
    {
        $links = self::where('email', $email)
            ->where('user_id', $deviceUser?->id)
            ->whereNotNull('code_hash')
            ->where('code_attempts', '<', self::MAX_ATTEMPTS)
            ->where('expires_at', '>', now())
            ->lockForUpdate()
            ->get();

        $found = $links->first(fn (self $link): bool => hash_equals($link->code_hash, self::hashCode($code)));

        if (! $found) {
            self::whereKey($links->modelKeys())->increment('code_attempts');
        }

        return $found;
    }

    /** Le code est court : son empreinte dépend de la clé de l'app, pour ne pas se deviner depuis la base. */
    private static function hashCode(string $code): string
    {
        return hash_hmac('sha256', $code, (string) config('app.key'));
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
