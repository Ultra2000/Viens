<?php

namespace App\Models;

use App\Enums\Rsvp;
use Database\Factories\GuestFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * Une personne qui a répondu à une invitation, sans compte.
 * Elle garde un jeton (côté appareil) pour modifier sa réponse.
 */
#[Fillable(['name', 'color', 'rsvp', 'note', 'plus_ones', 'plus_one_names', 'email'])]
#[Hidden(['token_hash', 'email'])]
class Guest extends Model
{
    /** @use HasFactory<GuestFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'rsvp' => Rsvp::class,
            'plus_ones' => 'integer',
            'plus_one_names' => 'array',
            'approved_at' => 'datetime',
            'terms_accepted_at' => 'datetime',
        ];
    }

    /**
     * Donne son jeton à un nouvel invité et enregistre son empreinte.
     *
     * L'appareil peut proposer le sien ($wanted), long et aléatoire : s'il renvoie sa réponse parce que
     * le réseau a coupé avant la nôtre, on le reconnaît au lieu de le compter deux fois.
     */
    public function issueToken(?string $wanted = null): string
    {
        $usable = $wanted !== null
            && preg_match('/^[A-Za-z0-9]{40,64}$/', $wanted) === 1
            && self::where('token_hash', hash('sha256', $wanted))->doesntExist();
        $token = $usable ? $wanted : Str::random(48);
        $this->token_hash = hash('sha256', $token);

        return $token;
    }

    public static function findByToken(Party $party, ?string $token): ?self
    {
        if (! $token) {
            return null;
        }

        return $party->guests()->where('token_hash', hash('sha256', $token))->first();
    }

    /**
     * L'invité qui fait la requête : par son jeton (X-Guest-Token), sinon par son compte s'il est connecté.
     */
    public static function fromRequest(Party $party, Request $request): ?self
    {
        $byToken = self::findByToken($party, $request->header('X-Guest-Token'));

        if ($byToken) {
            return $byToken;
        }

        $user = $request->user('sanctum');

        return $user ? $party->guests()->whereBelongsTo($user)->first() : null;
    }

    /**
     * Valeurs par défaut, comme en base.
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'plus_ones' => 0,
    ];

    /** « Inès +2 », pour l'organisateur. */
    public function nameWithPlusOnes(): string
    {
        return $this->plus_ones > 0 ? "{$this->name} +{$this->plus_ones}" : $this->name;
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
     * @return BelongsTo<Party, $this>
     */
    public function party(): BelongsTo
    {
        return $this->belongsTo(Party::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Ce qu'il a réservé dans « qui ramène quoi ».
     *
     * @return HasMany<BringClaim, $this>
     */
    public function claims(): HasMany
    {
        return $this->hasMany(BringClaim::class)->oldest('id');
    }

    /**
     * « 2 boissons, chips », ou null s'il ne ramène rien. Les réservations doivent être chargées avec leur ligne.
     */
    public function bringSummary(): ?string
    {
        $parts = $this->claims
            ->filter(fn (BringClaim $claim): bool => $claim->item !== null)
            ->map(fn (BringClaim $claim): string => BringItem::describe($claim->item->label, $claim->quantity));

        return $parts->isEmpty() ? null : $parts->join(', ');
    }

    /**
     * L'idée de cadeau commun pour laquelle il a voté.
     *
     * @return BelongsTo<GiftIdea, $this>
     */
    public function giftIdea(): BelongsTo
    {
        return $this->belongsTo(GiftIdea::class);
    }

    /**
     * @return BelongsToMany<PartyDateOption, $this>
     */
    public function votes(): BelongsToMany
    {
        return $this->belongsToMany(PartyDateOption::class, 'date_votes');
    }
}
