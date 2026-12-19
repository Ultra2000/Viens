<?php

namespace App\Models;

use App\Enums\Currency;
use App\Enums\PosterColor;
use App\Enums\WishlistOccasion;
use App\Models\Concerns\HasShareLink;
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
#[Fillable(['title', 'occasion', 'color', 'occasion_on', 'note', 'currency'])]
class Wishlist extends Model
{
    /** @use HasFactory<WishlistFactory> */
    use HasFactory, HasUlids;

    use HasShareLink;

    public const MAX_ITEMS = 50;

    /**
     * Valeur par défaut, comme en base.
     *
     * @var array<string, mixed>
     */
    protected $attributes = ['currency' => 'EUR'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'color' => PosterColor::class,
            'occasion' => WishlistOccasion::class,
            'occasion_on' => 'date',
            'currency' => Currency::class,
        ];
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
