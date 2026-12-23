<?php

namespace App\Support;

use App\Models\Party;
use App\Models\PartyPhoto;
use GdImage;
use Illuminate\Support\Facades\Storage;

/**
 * L'image d'aperçu d'un lien d'invitation (WhatsApp, iMessage, Messenger…), 1200 × 630.
 * Le fond vient de resources/posters (généré par scripts/affiches-partage.js, avec les dessins de l'app) ;
 * on n'y écrit que ce que dit déjà le lien : qui invite, et à quoi.
 * Si l'affiche a une photo, elle remplit l'image et les textes sont posés sur des étiquettes.
 */
class SharePoster
{
    public const WIDTH = 1200;

    public const HEIGHT = 630;

    private const LEFT = 64;

    /** Largeur du titre, à gauche du dessin. */
    private const TITLE_WIDTH = 510;

    private const TITLE_HEIGHT = 390;

    private const INK = 0x17132A;

    /** Les couleurs d'affiche de l'app (src/theme/tokens.ts). */
    private const COLORS = ['pink' => 0xFF5C8A, 'lime' => 0xD4F25A, 'lilac' => 0xC9BCFF, 'tangerine' => 0xFF8A3D];

    /** Les octets de l'image : un JPEG si l'affiche a une photo, un PNG sinon. */
    public static function render(Party $party): string
    {
        $photo = $party->cover_path ? Storage::disk(PartyPhoto::DISK)->get($party->cover_path) : null;
        $photo = $photo ? @imagecreatefromstring($photo) : null;

        return $photo instanceof GdImage ? self::onPhoto($party, $photo) : self::onDrawing($party);
    }

    private static function onDrawing(Party $party): string
    {
        $image = imagecreatefrompng(resource_path("posters/{$party->kind->value}-{$party->color->value}.png"));
        imagepalettetotruecolor($image);
        $ink = imagecolorallocate($image, 0x17, 0x13, 0x2A);

        self::note($image, self::noteText($party), $ink);

        $font = resource_path('fonts/BricolageGrotesque-ExtraBold.ttf');
        [$size, $lines] = self::fit(self::printable($party->title), $font, self::TITLE_WIDTH, self::TITLE_HEIGHT);
        $lineHeight = $size * 1.4;
        $baseline = self::HEIGHT - 64 - (count($lines) - 1) * $lineHeight;

        foreach ($lines as $i => $line) {
            imagettftext($image, $size, 0, self::LEFT, (int) round($baseline + $i * $lineHeight), $ink, $font, $line);
        }

        imagetruecolortopalette($image, false, 128);
        ob_start();
        imagepng($image, null, 9);

        return (string) ob_get_clean();
    }

    private static function onPhoto(Party $party, GdImage $photo): string
    {
        $image = imagecreatetruecolor(self::WIDTH, self::HEIGHT);

        // La photo remplit l'image, recadrée là où l'organisateur l'a placée.
        $width = imagesx($photo);
        $height = imagesy($photo);
        $scale = max(self::WIDTH / $width, self::HEIGHT / $height);
        $cropWidth = (int) round(self::WIDTH / $scale);
        $cropHeight = (int) round(self::HEIGHT / $scale);
        imagecopyresampled($image, $photo, 0, 0, intdiv(($width - $cropWidth) * $party->cover_x, 100), intdiv(($height - $cropHeight) * $party->cover_y, 100), self::WIDTH, self::HEIGHT, $cropWidth, $cropHeight);

        $title = self::printable($party->title);

        if ($title !== '') {
            $font = resource_path('fonts/BricolageGrotesque-ExtraBold.ttf');
            [$size, $lines] = self::fit($title, $font, 860, 230);
            $labelHeight = (int) round(count($lines) * $size * 1.4 + 40);
            self::label($image, $lines, $size, $font, 48, self::HEIGHT - 48 - $labelHeight, self::COLORS[$party->color->value]);
        }

        $font = resource_path('fonts/Caveat-Bold.ttf');
        [$size, $lines] = self::fit(self::noteText($party), $font, 700, 70, 44.0);
        self::label($image, $lines, $size, $font, 48, 44, 0xFFFFFF);

        ob_start();
        imagejpeg($image, null, 82);

        return (string) ob_get_clean();
    }

    /**
     * Une étiquette à bord noir et ombre décalée, comme les cartes de l'app.
     *
     * @param  list<string>  $lines
     */
    private static function label(GdImage $image, array $lines, float $size, string $font, int $x, int $y, int $color): void
    {
        $lineHeight = $size * 1.4;
        $width = max(array_map(fn (string $line): int => self::width($line, $size, $font), $lines)) + 56;
        $height = (int) round(count($lines) * $lineHeight + 40);

        imagefilledrectangle($image, $x + 8, $y + 8, $x + $width + 8, $y + $height + 8, self::INK);
        imagefilledrectangle($image, $x, $y, $x + $width, $y + $height, self::INK);
        imagefilledrectangle($image, $x + 5, $y + 5, $x + $width - 5, $y + $height - 5, $color);

        foreach ($lines as $i => $line) {
            imagettftext($image, $size, 0, $x + 28, (int) round($y + 20 + $size * 1.18 + $i * $lineHeight), self::INK, $font, $line);
        }
    }

    private static function noteText(Party $party): string
    {
        return self::printable($party->host->name).($party->isOver() ? ' te dit merci' : ' t’invite !');
    }

    /** La phrase manuscrite, un peu penchée comme dans l'app, réduite si le prénom est long. */
    private static function note(GdImage $image, string $text, int $ink): void
    {
        $font = resource_path('fonts/Caveat-Bold.ttf');
        $size = 48;

        while ($size > 20 && self::width($text, $size, $font) > self::TITLE_WIDTH) {
            $size -= 2;
        }

        imagettftext($image, $size, 4, self::LEFT, 130, $ink, $font, $text);
    }

    /**
     * La plus grande taille où le titre tient, sans couper de mot.
     *
     * @return array{float, list<string>}
     */
    private static function fit(string $title, string $font, int $width, int $height, float $largest = 72.0): array
    {
        for ($size = $largest; $size >= 26; $size -= 2) {
            $lines = self::wrap($title, $size, $font, $width);
            $tooWide = array_any($lines, fn (string $line): bool => self::width($line, $size, $font) > $width);

            if (! $tooWide && count($lines) * $size * 1.4 <= $height) {
                return [$size, $lines];
            }
        }

        // Un seul mot interminable : on le coupe plutôt que de passer sur le dessin.
        $line = $title;

        while (mb_strlen($line) > 1 && self::width($line.'…', 26, $font) > $width) {
            $line = mb_substr($line, 0, -1);
        }

        return [26.0, [$line === $title ? $line : $line.'…']];
    }

    /**
     * @return list<string>
     */
    private static function wrap(string $title, float $size, string $font, int $width): array
    {
        $lines = [''];

        foreach (explode(' ', $title) as $word) {
            $last = array_key_last($lines);
            $longer = ltrim($lines[$last].' '.$word);

            if ($lines[$last] === '' || self::width($longer, $size, $font) <= $width) {
                $lines[$last] = $longer;
            } else {
                $lines[] = $word;
            }
        }

        return $lines;
    }

    private static function width(string $text, float $size, string $font): int
    {
        $box = imagettfbbox($size, 0, $font, $text);

        return $box[2] - $box[0];
    }

    /** Les polices n'ont ni emoji ni alphabets non latins : on les retire de l'image (le titre du lien les garde). */
    private static function printable(string $text): string
    {
        $latin = preg_replace('/[^\x{20}-\x{7E}\x{A0}-\x{17F}\x{2013}\x{2014}\x{2018}-\x{201D}\x{2026}\x{20AC}]/u', '', $text);

        return trim((string) preg_replace('/\s+/u', ' ', (string) $latin));
    }
}
