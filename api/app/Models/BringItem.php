<?php

namespace App\Models;

use Database\Factories\BringItemFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Une ligne de « qui ramène quoi » : ce qu'il faut, en quelle quantité.
 * Plusieurs invités peuvent en réserver une partie ; la ligne est complète
 * quand les réservations atteignent la quantité demandée.
 *
 * Ajoutée par l'organisateur, ou proposée par un invité (added_by_guest_id).
 */
#[Fillable(['label', 'quantity', 'position'])]
class BringItem extends Model
{
    /** @use HasFactory<BringItemFactory> */
    use HasFactory;

    public const MAX_QUANTITY = 99;

    public const MAX_PER_PARTY = 30;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'quantity' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<Party, $this>
     */
    public function party(): BelongsTo
    {
        return $this->belongsTo(Party::class);
    }

    /**
     * L'invité qui a proposé cette contribution, s'il ne s'agit pas d'une demande de l'organisateur.
     *
     * @return BelongsTo<Guest, $this>
     */
    public function addedBy(): BelongsTo
    {
        return $this->belongsTo(Guest::class, 'added_by_guest_id');
    }

    /**
     * @return HasMany<BringClaim, $this>
     */
    public function claims(): HasMany
    {
        return $this->hasMany(BringClaim::class)->oldest('id');
    }

    public function reserved(): int
    {
        return (int) $this->claims->sum('quantity');
    }

    /**
     * Ce qui reste à réserver, sans compter ce que l'invité donné a déjà pris.
     */
    public function remainingFor(?Guest $guest = null): int
    {
        $others = $this->claims
            ->reject(fn (BringClaim $claim): bool => $guest !== null && $claim->guest_id === $guest->id)
            ->sum('quantity');

        return max(0, $this->quantity - (int) $others);
    }

    public function isComplete(): bool
    {
        return $this->reserved() >= $this->quantity;
    }

    public function isProposedBy(Guest $guest): bool
    {
        return $this->added_by_guest_id === $guest->id;
    }

    /**
     * « 2 boissons », « chips » : pour les résumés (accueil, notifications).
     */
    public static function describe(string $label, int $quantity): string
    {
        $label = mb_strtolower($label);

        return $quantity > 1 ? "{$quantity} {$label}" : $label;
    }
}
