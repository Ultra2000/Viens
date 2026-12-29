<?php

namespace App\Models;

use App\Enums\Currency;
use App\Enums\PartyKind;
use App\Enums\PosterColor;
use App\Enums\Rsvp;
use Carbon\CarbonInterface;
use Database\Factories\PartyFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\URL;

/**
 * Une soirée. Son lien d'invitation porte un identifiant long et aléatoire (link) ;
 * le code court (code), facultatif, se dit à voix haute et passe par une recherche limitée.
 */
#[Fillable([
    'title', 'color', 'kind', 'starts_at', 'place', 'city', 'address', 'address_approval',
    'description', 'bring_enabled', 'kitty_enabled', 'kitty_url', 'kitty_phone', 'kitty_network',
    'gift_enabled', 'gift_for', 'gift_goal', 'gift_surprise', 'gift_url', 'gift_phone', 'gift_network', 'gift_currency', 'max_plus_ones',
])]
class Party extends Model
{
    /** @use HasFactory<PartyFactory> */
    use HasFactory, HasUlids;

    /** Durée d'une soirée, en heures : au-delà, elle est terminée. */
    public const LENGTH_HOURS = 6;

    /** Les photos hors album sont effacées un an après la soirée ; on prévient un mois avant. */
    public const PHOTO_KEEP_MONTHS = 12;

    public const PHOTO_WARN_MONTHS = 11;

    /** Accompagnants qu'un organisateur peut accepter par invité, au plus. */
    public const MAX_PLUS_ONES = 5;

    /** Caractères des codes d'invitation : sans 0/O, 1/l/i, pour être lus à voix haute. */
    public const CODE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

    /**
     * Valeurs par défaut, comme en base, pour qu'une soirée tout juste créée les renvoie.
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'gift_enabled' => false,
        'gift_surprise' => true,
        'gift_currency' => 'EUR',
        'max_plus_ones' => 0,
        'cover_x' => 50,
        'cover_y' => 50,
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'color' => PosterColor::class,
            'kind' => PartyKind::class,
            'starts_at' => 'datetime',
            'bring_enabled' => 'boolean',
            'kitty_enabled' => 'boolean',
            'address_approval' => 'boolean',
            'photos_warned_at' => 'datetime',
            'reminded_at' => 'datetime',
            'gift_enabled' => 'boolean',
            'gift_goal' => 'integer',
            'gift_surprise' => 'boolean',
            'gift_currency' => Currency::class,
            'max_plus_ones' => 'integer',
            'cover_x' => 'integer',
            'cover_y' => 'integer',
            'cover_width' => 'integer',
            'cover_height' => 'integer',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Party $party): void {
            $party->link ??= self::newLink();
            $party->code ??= self::uniqueCode();
        });

        // Reportée à un autre jour après le rappel de la veille : il repartira la veille de la nouvelle date.
        static::updating(function (Party $party): void {
            if ($party->reminded_at && $party->isDirty('starts_at') && ! self::sameDay($party->getOriginal('starts_at'), $party->starts_at)) {
                $party->reminded_at = null;
            }
        });
    }

    private static function sameDay(?CarbonInterface $a, ?CarbonInterface $b): bool
    {
        return $a?->copy()->setTimezone('Europe/Paris')->toDateString() === $b?->copy()->setTimezone('Europe/Paris')->toDateString();
    }

    /** Longueur de l'identifiant du lien : 31^20, soit environ 2^99 possibilités. */
    public const LINK_LENGTH = 20;

    /**
     * Un identifiant de lien d'invitation, impossible à deviner.
     */
    public static function newLink(): string
    {
        $link = '';
        for ($i = 0; $i < self::LINK_LENGTH; $i++) {
            $link .= self::CODE_ALPHABET[random_int(0, strlen(self::CODE_ALPHABET) - 1)];
        }

        return $link;
    }

    /**
     * Génère un code de 5 caractères qui n'est pas déjà pris.
     */
    public static function uniqueCode(int $length = 5): string
    {
        do {
            $code = '';
            for ($i = 0; $i < $length; $i++) {
                $code .= self::CODE_ALPHABET[random_int(0, strlen(self::CODE_ALPHABET) - 1)];
            }
        } while (self::where('code', $code)->exists());

        return $code;
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function host(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /**
     * @return HasMany<PartyDateOption, $this>
     */
    public function dateOptions(): HasMany
    {
        return $this->hasMany(PartyDateOption::class)->orderBy('starts_at');
    }

    /**
     * @return HasMany<Guest, $this>
     */
    public function guests(): HasMany
    {
        return $this->hasMany(Guest::class)->latest('updated_at');
    }

    /**
     * Ceux que l'organisateur a bloqués.
     *
     * @return HasMany<PartyBlock, $this>
     */
    public function blocks(): HasMany
    {
        return $this->hasMany(PartyBlock::class)->oldest('id');
    }

    /**
     * @return HasMany<BringItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(BringItem::class)->orderBy('position');
    }

    /**
     * La soirée est terminée (6 h après son début, comme dans l'app) : on ne répond plus.
     */
    public function isOver(): bool
    {
        return $this->starts_at !== null && $this->starts_at->copy()->addHours(self::LENGTH_HOURS)->isPast();
    }

    /**
     * Le jour où les photos hors album seront effacées (un an après la soirée).
     */
    public function photosExpireAt(): ?CarbonInterface
    {
        return $this->starts_at?->copy()->addMonthsNoOverflow(self::PHOTO_KEEP_MONTHS);
    }

    /**
     * La soirée a commencé : on peut y ajouter des photos.
     */
    public function hasStarted(): bool
    {
        return $this->starts_at !== null && $this->starts_at->isPast();
    }

    /**
     * La discussion de la soirée.
     *
     * @return HasMany<ChatMessage, $this>
     */
    public function chatMessages(): HasMany
    {
        return $this->hasMany(ChatMessage::class);
    }

    /**
     * @return HasMany<PartyPhoto, $this>
     */
    public function photos(): HasMany
    {
        return $this->hasMany(PartyPhoto::class);
    }

    /**
     * Compteurs de photos à charger avec la soirée : photos_count, photo_authors_count et album_count.
     *
     * @return array<int|string, mixed>
     */
    public static function photoCounts(): array
    {
        return [
            'photos',
            'photos as photo_authors_count' => fn ($query) => $query->select(DB::raw('count(distinct author_name)')),
            'photos as album_count' => fn ($query) => $query->where('in_album', true),
        ];
    }

    /**
     * @return array{count: int, authors: int, album: int}
     */
    public function photoStats(): array
    {
        if (! $this->hasAttribute('photos_count')) {
            $this->loadCount(self::photoCounts());
        }

        return [
            'count' => (int) $this->photos_count,
            'authors' => (int) $this->photo_authors_count,
            'album' => (int) $this->album_count,
        ];
    }

    /**
     * @return HasMany<PartyMessage, $this>
     */
    public function messages(): HasMany
    {
        return $this->hasMany(PartyMessage::class)->latest()->latest('id');
    }

    /**
     * Les idées du cadeau commun, dans l'ordre où elles ont été proposées.
     *
     * @return HasMany<GiftIdea, $this>
     */
    public function giftIdeas(): HasMany
    {
        return $this->hasMany(GiftIdea::class)->orderBy('id');
    }

    /**
     * La partie « cadeau commun » se montre-t-elle à qui présente cette clé ?
     * Sans mode surprise, à tout le monde ; avec, seulement au lien des complices.
     */
    public function giftVisibleWith(?string $key): bool
    {
        if (! $this->gift_enabled) {
            return false;
        }

        return ! $this->gift_surprise || ($key !== null && $this->gift_key !== null && hash_equals($this->gift_key, $key));
    }

    /** Le lien des complices : l'invitation, plus la clé qui montre le cadeau. */
    public function giftShareUrl(): ?string
    {
        return $this->gift_key ? $this->shareUrl().'?k='.$this->gift_key : null;
    }

    /**
     * La photo de fond de l'affiche, par un lien signé comme les photos ; nulle : affiche en couleur.
     * x et y : la partie à montrer quand elle est recadrée, en %.
     *
     * @return array{url: string, width: ?int, height: ?int, x: int, y: int}|null
     */
    public function cover(): ?array
    {
        if (! $this->cover_path) {
            return null;
        }

        return [
            'url' => URL::temporarySignedRoute('v1.parties.cover.show', PartyPhoto::linkExpiry(), ['party' => $this->id, 'v' => pathinfo($this->cover_path, PATHINFO_FILENAME)]),
            'width' => $this->cover_width,
            'height' => $this->cover_height,
            'x' => $this->cover_x,
            'y' => $this->cover_y,
        ];
    }

    public function isPoll(): bool
    {
        return $this->starts_at === null;
    }

    public function shareUrl(): string
    {
        return config('app.share_url').$this->link;
    }

    /**
     * Charge tout ce qu'affichent les écrans d'une soirée, en un nombre fixe de requêtes.
     */
    /**
     * L'adresse exacte (et la cagnotte) : pour ceux qui viennent ou hésitent,
     * et, si l'organisateur valide les réponses, seulement après sa validation.
     */
    public function addressVisibleTo(?Guest $guest): bool
    {
        if (! $guest || ! in_array($guest->rsvp, [Rsvp::Yes, Rsvp::Maybe], true)) {
            return false;
        }

        return ! $this->address_approval || $guest->approved_at !== null;
    }

    public function loadDetails(): static
    {
        return $this->load([
            'host',
            'blocks',
            'guests.claims.item:id,label',
            'guests.votes:party_date_options.id',
            'items.claims.guest:id,name,color',
            'items.addedBy:id,name',
            'dateOptions' => fn ($query) => $query->withCount('voters'),
            'messages' => fn ($query) => $query->limit(PartyMessage::SHOWN),
            'giftIdeas' => fn ($query) => $query->withCount('voters'),
        ]);
    }

    /**
     * Les réponses. « yes » compte des personnes : chaque invité qui vient, avec ses accompagnants.
     *
     * @return array{yes: int, maybe: int, no: int}
     */
    public function rsvpCounts(): array
    {
        $byRsvp = $this->guests->countBy(fn (Guest $guest): string => $guest->rsvp?->value ?? 'none');

        return [
            'yes' => $this->guests
                ->filter(fn (Guest $guest): bool => $guest->rsvp === Rsvp::Yes)
                ->sum(fn (Guest $guest): int => 1 + $guest->plus_ones),
            'maybe' => $byRsvp->get('maybe', 0),
            'no' => $byRsvp->get('no', 0),
        ];
    }

    /** Nombre de personnes ayant répondu au sondage de dates, y compris « aucune date ne me va » (ni vote, ni réponse). */
    public function pollRespondents(): int
    {
        return $this->guests->filter(fn (Guest $guest): bool => $guest->rsvp === null || $guest->votes->isNotEmpty())->count();
    }
}
