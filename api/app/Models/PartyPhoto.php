<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Database\Factories\PartyPhotoFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Prunable;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;

/**
 * Une photo de la soirée. Son identifiant (ULID) sert aussi d'adresse du fichier :
 * impossible à deviner, la photo n'est visible que par ceux qui ont le lien de la soirée.
 */
#[Fillable(['by_host', 'author_name', 'author_color', 'path', 'thumb_path', 'width', 'height', 'in_album'])]
class PartyPhoto extends Model
{
    /** @use HasFactory<PartyPhotoFactory> */
    use HasFactory, HasUlids, Prunable;

    /** Disque où sont rangés les fichiers. */
    public const DISK = 'local';

    /** Photos par soirée, au plus. */
    public const MAX_PER_PARTY = 1000;

    /** Photos par invité, au plus. */
    public const MAX_PER_GUEST = 200;

    /** Photos, tous ensemble, de ceux qui ont le lien mais n'ont pas répondu à l'invitation. */
    public const MAX_UNKNOWN = 200;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'by_host' => 'boolean',
            'in_album' => 'boolean',
        ];
    }

    /**
     * Effacées chaque nuit (model:prune) : les photos hors album, un an après la soirée.
     * L'album choisi par l'organisateur reste, jusqu'à la suppression de la soirée.
     *
     * @return Builder<PartyPhoto>
     */
    public function prunable(): Builder
    {
        return static::query()
            ->where('in_album', false)
            ->whereHas('party', fn (Builder $query) => $query->where('starts_at', '<=', now()->subMonthsNoOverflow(Party::PHOTO_KEEP_MONTHS)));
    }

    protected static function booted(): void
    {
        static::deleted(function (PartyPhoto $photo): void {
            Storage::disk(self::DISK)->delete(array_filter([$photo->path, $photo->thumb_path]));
        });
    }

    /**
     * Dossier des photos d'une soirée.
     */
    public static function directory(Party $party): string
    {
        return "photos/{$party->id}";
    }

    /**
     * Les liens des photos sont signés et expirent : sans passer par l'invitation, on ne peut pas les ouvrir.
     * Un lien reste le même pendant une fenêtre de 12 h (le téléphone garde la photo en cache),
     * puis il vaut encore au moins 12 h : entre 12 et 24 h en tout.
     */
    public const LINK_WINDOW_SECONDS = 43200;

    public static function linkExpiry(): CarbonInterface
    {
        $window = self::LINK_WINDOW_SECONDS;
        $start = intdiv(now()->getTimestamp(), $window) * $window;

        return Carbon::createFromTimestamp($start + 2 * $window);
    }

    public function url(): string
    {
        return URL::temporarySignedRoute('v1.photos.show', self::linkExpiry(), ['photo' => $this]);
    }

    /** La miniature, ou la photo elle-même si la miniature n'a pas pu être faite. */
    public function thumbUrl(): string
    {
        return $this->thumb_path
            ? URL::temporarySignedRoute('v1.photos.thumb', self::linkExpiry(), ['photo' => $this])
            : $this->url();
    }

    /** Deux lettres pour l'avatar : « Inès » → « IN ». */
    public function authorInitials(): string
    {
        $parts = preg_split('/\s+/', trim($this->author_name)) ?: [];
        $letters = count($parts) > 1
            ? mb_substr($parts[0], 0, 1).mb_substr($parts[1], 0, 1)
            : mb_substr($this->author_name, 0, 2);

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
     * @return BelongsTo<Guest, $this>
     */
    public function guest(): BelongsTo
    {
        return $this->belongsTo(Guest::class);
    }
}
