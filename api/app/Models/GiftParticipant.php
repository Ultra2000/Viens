<?php

namespace App\Models;

use Database\Factories\GiftParticipantFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

/**
 * Une personne qui participe à un tirage de cadeaux, sans compte.
 */
#[Fillable(['name', 'color', 'position', 'wishes'])]
#[Hidden(['token_hash', 'recipient_id', 'personal_key'])]
class GiftParticipant extends Model
{
    /** @use HasFactory<GiftParticipantFactory> */
    use HasFactory;

    public const MAX_WISHES = 10;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'wishes' => 'array',
            'claimed_at' => 'datetime',
            'revealed_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (GiftParticipant $participant): void {
            $participant->personal_key ??= Str::random(24);
        });
    }

    /**
     * Son lien personnel : il réserve directement son prénom, sans passer par la liste.
     */
    public function personalUrl(GiftExchange $exchange): string
    {
        return $exchange->shareUrl().'?p='.$this->personal_key;
    }

    /**
     * L'organisateur libère le prénom (erreur, téléphone perdu) : quelqu'un pourra le reprendre.
     */
    public function release(): void
    {
        $this->token_hash = null;
        $this->claimed_at = null;
        $this->revealed_at = null;

        // Le compte qui avait pris ce prénom ne doit plus y accéder ; l'organisateur, lui, reste reconnu par le sien.
        if ($this->user_id !== $this->exchange->user_id) {
            $this->user_id = null;
        }
    }

    /**
     * « C'est moi » : crée le jeton de l'appareil. Le jeton en clair n'est renvoyé qu'une fois.
     */
    public function claim(): string
    {
        $token = Str::random(48);
        $this->token_hash = hash('sha256', $token);
        $this->claimed_at = now();

        return $token;
    }

    public function isClaimed(): bool
    {
        return $this->claimed_at !== null;
    }

    public static function findByToken(GiftExchange $exchange, ?string $token): ?self
    {
        if (! $token) {
            return null;
        }

        return $exchange->participants()->where('token_hash', hash('sha256', $token))->first();
    }

    /** Deux lettres pour l'avatar : « Inès » → « IN ». */
    public function initials(): string
    {
        $parts = preg_split('/\s+/', trim($this->name)) ?: [];
        $letters = count($parts) > 1
            ? mb_substr($parts[0], 0, 1).mb_substr($parts[1], 0, 1)
            : mb_substr($this->name, 0, 2);

        return mb_strtoupper($letters);
    }

    /**
     * @return list<string>
     */
    public function wishList(): array
    {
        return array_values($this->wishes ?? []);
    }

    /**
     * @return BelongsTo<GiftExchange, $this>
     */
    public function exchange(): BelongsTo
    {
        return $this->belongsTo(GiftExchange::class, 'gift_exchange_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return BelongsTo<GiftParticipant, $this>
     */
    public function recipient(): BelongsTo
    {
        return $this->belongsTo(self::class, 'recipient_id');
    }
}
