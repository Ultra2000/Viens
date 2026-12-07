<?php

namespace App\Models;

use Database\Factories\PotContributionFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

/**
 * Quelqu'un qui a rejoint un cadeau commun : son prénom, son vote, ce qu'il déclare donner.
 * Sans compte, il est reconnu par le jeton de son appareil (en-tête X-Pot-Token).
 */
#[Fillable(['name', 'color', 'amount', 'pot_idea_id'])]
#[Hidden(['token_hash', 'user_id'])]
class PotContribution extends Model
{
    /** @use HasFactory<PotContributionFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'amount' => 'integer',
        ];
    }

    /**
     * La participation de la personne qui regarde : son appareil (jeton) ou son compte.
     */
    public static function findFor(Pot $pot, ?string $token, ?User $user): ?self
    {
        if (! $token && ! $user) {
            return null;
        }

        return $pot->contributions()
            ->where(function ($query) use ($token, $user): void {
                if ($token) {
                    $query->orWhere('token_hash', self::hashToken($token));
                }
                if ($user) {
                    $query->orWhere('user_id', $user->id);
                }
            })
            ->first();
    }

    public static function hashToken(string $token): string
    {
        return hash('sha256', $token);
    }

    /** Jeton remis à l'appareil à sa première participation. */
    public static function newToken(): string
    {
        return Str::random(48);
    }

    /**
     * @return BelongsTo<Pot, $this>
     */
    public function pot(): BelongsTo
    {
        return $this->belongsTo(Pot::class);
    }

    /**
     * @return BelongsTo<PotIdea, $this>
     */
    public function idea(): BelongsTo
    {
        return $this->belongsTo(PotIdea::class, 'pot_idea_id');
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
