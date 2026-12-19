<?php

namespace App\Models;

use App\Enums\Currency;
use App\Enums\GiftTheme;
use App\Models\Concerns\HasShareLink;
use Carbon\CarbonInterface;
use Database\Factories\GiftExchangeFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Un tirage de cadeaux : chaque participant offre un cadeau à une personne tirée au sort.
 *
 * Personne ne voit qui offre à qui, pas même l'organisateur : il ne partage qu'un lien
 * de groupe, et chacun s'y reconnaît (« C'est moi ») pour découvrir son propre tirage.
 */
#[Fillable(['title', 'theme', 'budget', 'currency', 'party_id', 'exchange_at'])]
class GiftExchange extends Model
{
    /** @use HasFactory<GiftExchangeFactory> */
    use HasFactory, HasUlids;

    use HasShareLink;

    public const MIN_PARTICIPANTS = 3;

    public const MAX_PARTICIPANTS = 40;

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
            'theme' => GiftTheme::class,
            'budget' => 'integer',
            'currency' => Currency::class,
            'exchange_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function host(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /**
     * @return BelongsTo<Party, $this>
     */
    public function party(): BelongsTo
    {
        return $this->belongsTo(Party::class);
    }

    /**
     * @return HasMany<GiftParticipant, $this>
     */
    public function participants(): HasMany
    {
        return $this->hasMany(GiftParticipant::class)->orderBy('position');
    }

    /**
     * @return HasMany<GiftExclusion, $this>
     */
    public function exclusions(): HasMany
    {
        return $this->hasMany(GiftExclusion::class);
    }

    /** Date de l'échange : celle de la soirée choisie, sinon la date libre. */
    public function exchangeDate(): ?CarbonInterface
    {
        return $this->party?->starts_at ?? $this->exchange_at;
    }

    public function shareUrl(): string
    {
        return config('app.draw_share_url').$this->code;
    }

    public function loadDetails(): static
    {
        return $this->load(['host', 'party', 'participants', 'exclusions']);
    }
}
