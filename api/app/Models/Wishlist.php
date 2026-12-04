<?php

namespace App\Models;

use App\Enums\PosterColor;
use App\Enums\WishlistOccasion;
use Database\Factories\WishlistFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Une liste d'envies : la personne fêtée y met les cadeaux qui lui feraient plaisir
 * et partage le lien. Chaque ami réserve celui qu'il offre, pour qu'il n'y ait pas de doublon.
 *
 * La surprise est gardée : la personne fêtée voit qu'un cadeau est « pris », jamais par qui.
 */
#[Fillable(['title', 'occasion', 'color', 'occasion_on', 'note'])]
class Wishlist extends Model
{
    /** @use HasFactory<WishlistFactory> */
    use HasFactory, HasUlids;

    public const MAX_ITEMS = 50;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'color' => PosterColor::class,
            'occasion' => WishlistOccasion::class,
            'occasion_on' => 'date',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Wishlist $wishlist): void {
            $wishlist->code ??= self::uniqueCode();
        });
    }

    /**
     * Code de 5 caractères, comme les soirées (facile à dicter).
     */
    public static function uniqueCode(int $length = 5): string
    {
        do {
            $code = '';
            for ($i = 0; $i < $length; $i++) {
                $code .= Party::CODE_ALPHABET[random_int(0, strlen(Party::CODE_ALPHABET) - 1)];
            }
        } while (self::where('code', $code)->exists());

        return $code;
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /**
     * @return HasMany<WishItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(WishItem::class)->orderBy('position')->orderBy('id');
    }

    public function shareUrl(): string
    {
        return config('app.wishlist_share_url').$this->code;
    }

    public function isOwnedBy(?User $user): bool
    {
        return $user !== null && $user->id === $this->user_id;
    }
}
