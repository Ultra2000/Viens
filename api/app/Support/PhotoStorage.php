<?php

namespace App\Support;

use App\Models\Party;
use App\Models\PartyPhoto;
use GdImage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Range une photo envoyée sur le disque du serveur, avec une miniature pour la galerie.
 * L'app réduit déjà les photos avant l'envoi ; la miniature (GD) allège la grille.
 */
class PhotoStorage
{
    /** Plus grand côté de la miniature, en pixels. */
    public const THUMB_SIZE = 480;

    /**
     * @return array{path: string, thumb_path: string|null, width: int|null, height: int|null}
     */
    public static function store(Party $party, UploadedFile $file): array
    {
        $directory = PartyPhoto::directory($party);
        $name = Str::lower((string) Str::ulid());
        $extension = $file->guessExtension() ?: 'jpg';

        $path = $file->storeAs($directory, "{$name}.{$extension}", PartyPhoto::DISK);
        [$width, $height] = @getimagesize($file->getRealPath()) ?: [null, null];

        return [
            'path' => $path,
            'thumb_path' => self::thumbnail($file, "{$directory}/{$name}_thumb.jpg"),
            'width' => $width,
            'height' => $height,
        ];
    }

    /**
     * Toutes les photos d'une soirée supprimée.
     */
    public static function forget(Party $party): void
    {
        Storage::disk(PartyPhoto::DISK)->deleteDirectory(PartyPhoto::directory($party));
    }

    /**
     * Miniature JPEG ; null si GD n'est pas là ou ne sait pas lire l'image (la galerie prend alors l'originale).
     */
    private static function thumbnail(UploadedFile $file, string $path): ?string
    {
        if (! function_exists('imagecreatefromstring')) {
            return null;
        }

        $source = @imagecreatefromstring((string) file_get_contents($file->getRealPath()));

        if (! $source instanceof GdImage) {
            return null;
        }

        $width = imagesx($source);
        $height = imagesy($source);
        $scale = min(1, self::THUMB_SIZE / max($width, $height));
        $thumb = imagescale($source, max(1, (int) round($width * $scale)), max(1, (int) round($height * $scale)));

        if (! $thumb instanceof GdImage) {
            return null;
        }

        ob_start();
        imagejpeg($thumb, null, 75);
        $saved = Storage::disk(PartyPhoto::DISK)->put($path, (string) ob_get_clean());

        return $saved ? $path : null;
    }
}
