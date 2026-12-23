<?php

namespace App\Support;

use App\Models\Party;
use App\Models\PartyPhoto;
use GdImage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * La photo de fond d'une affiche. Rangée avec les photos de la soirée, elle disparaît avec elle.
 * Toujours réenregistrée : l'aperçu du lien la montre à tous, sans le lieu ni l'appareil que cache un fichier d'origine.
 */
class PartyCover
{
    /** Plus grand côté gardé, en pixels. */
    public const MAX_SIDE = 1600;

    public static function store(Party $party, UploadedFile $file, int $x = 50, int $y = 50): bool
    {
        $source = @imagecreatefromstring((string) file_get_contents($file->getRealPath()));

        if (! $source instanceof GdImage) {
            return false;
        }

        $scale = min(1, self::MAX_SIDE / max(imagesx($source), imagesy($source)));
        $width = max(1, (int) round(imagesx($source) * $scale));
        $height = max(1, (int) round(imagesy($source) * $scale));

        // Fond blanc : un JPEG n'a pas de transparence.
        $image = imagecreatetruecolor($width, $height);
        imagefill($image, 0, 0, imagecolorallocate($image, 255, 255, 255));
        imagecopyresampled($image, $source, 0, 0, 0, 0, $width, $height, imagesx($source), imagesy($source));

        ob_start();
        imagejpeg($image, null, 80);

        return self::save($party, (string) ob_get_clean(), ['cover_width' => $width, 'cover_height' => $height, 'cover_x' => $x, 'cover_y' => $y]);
    }

    /** Reprendre la photo d'une ancienne soirée, placée pareil. */
    public static function copy(Party $from, Party $to): void
    {
        $content = $from->cover_path ? Storage::disk(PartyPhoto::DISK)->get($from->cover_path) : null;

        if ($content !== null) {
            self::save($to, $content, $from->only(['cover_width', 'cover_height', 'cover_x', 'cover_y']));
        }
    }

    public static function remove(Party $party): void
    {
        $old = $party->cover_path;
        $party->forceFill(['cover_path' => null])->save();

        if ($old) {
            Storage::disk(PartyPhoto::DISK)->delete($old);
        }
    }

    /**
     * Un nouveau nom à chaque photo : les téléphones ne ressortent pas l'ancienne de leur cache.
     *
     * @param  array<string, int|null>  $place
     */
    private static function save(Party $party, string $content, array $place): bool
    {
        $disk = Storage::disk(PartyPhoto::DISK);
        $path = PartyPhoto::directory($party).'/affiche_'.Str::lower((string) Str::ulid()).'.jpg';

        if (! $disk->put($path, $content)) {
            return false;
        }

        $old = $party->cover_path;
        $party->forceFill(['cover_path' => $path, ...$place])->save();

        if ($old) {
            $disk->delete($old);
        }

        return true;
    }
}
