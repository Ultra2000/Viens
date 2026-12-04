<?php

namespace App\Models;

use Database\Factories\PartyPhotoFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

/**
 * Une photo de la soirée. Son identifiant (ULID) sert aussi d'adresse du fichier :
 * impossible à deviner, la photo n'est visible que par ceux qui ont le lien de la soirée.
 */
#[Fillable(['by_host', 'author_name', 'author_color', 'path', 'thumb_path', 'width', 'height', 'in_album'])]
class PartyPhoto extends Model
{
    /** @use HasFactory<PartyPhotoFactory> */
    use HasFactory, HasUlids;

    /** Disque où sont rangés les fichiers. */
    public const DISK = 'local';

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

    public function url(): string
    {
        return route('v1.photos.show', $this);
    }

    /** La miniature, ou la photo elle-même si la miniature n'a pas pu être faite. */
    public function thumbUrl(): string
    {
        return $this->thumb_path ? route('v1.photos.thumb', $this) : $this->url();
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
