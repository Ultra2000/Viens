<?php

namespace App\Support;

use App\Models\Party;
use GdImage;

/**
 * L'image d'aperçu d'un lien d'invitation (WhatsApp, iMessage, Messenger…), 1200 × 630.
 * Le fond vient de resources/posters (généré par scripts/affiches-partage.js, avec les dessins de l'app) ;
 * on n'y écrit que ce que dit déjà le lien : qui invite, et à quoi.
 */
class SharePoster
{
    public const WIDTH = 1200;

    public const HEIGHT = 630;

    private const LEFT = 64;

    /** Largeur du titre, à gauche du dessin. */
    private const TITLE_WIDTH = 510;

    private const TITLE_HEIGHT = 390;

    public static function png(Party $party): string
    {
        $image = imagecreatefrompng(resource_path("posters/{$party->kind->value}-{$party->color->value}.png"));
        imagepalettetotruecolor($image);
        $ink = imagecolorallocate($image, 0x17, 0x13, 0x2A);

        $note = self::printable($party->host->name).($party->isOver() ? ' te dit merci' : ' t’invite !');
        self::note($image, $note, $ink);

        $font = resource_path('fonts/BricolageGrotesque-ExtraBold.ttf');
        [$size, $lines] = self::fit(self::printable($party->title), $font);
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
    private static function fit(string $title, string $font): array
    {
        for ($size = 72.0; $size >= 26; $size -= 2) {
            $lines = self::wrap($title, $size, $font);
            $tooWide = array_any($lines, fn (string $line): bool => self::width($line, $size, $font) > self::TITLE_WIDTH);

            if (! $tooWide && count($lines) * $size * 1.4 <= self::TITLE_HEIGHT) {
                return [$size, $lines];
            }
        }

        // Un seul mot interminable : on le coupe plutôt que de passer sur le dessin.
        $line = $title;

        while (mb_strlen($line) > 1 && self::width($line.'…', 26, $font) > self::TITLE_WIDTH) {
            $line = mb_substr($line, 0, -1);
        }

        return [26.0, [$line === $title ? $line : $line.'…']];
    }

    /**
     * @return list<string>
     */
    private static function wrap(string $title, float $size, string $font): array
    {
        $lines = [''];

        foreach (explode(' ', $title) as $word) {
            $last = array_key_last($lines);
            $longer = ltrim($lines[$last].' '.$word);

            if ($lines[$last] === '' || self::width($longer, $size, $font) <= self::TITLE_WIDTH) {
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
