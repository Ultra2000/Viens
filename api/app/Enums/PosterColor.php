<?php

namespace App\Enums;

/** Couleurs d'affiche du design system Viens. */
enum PosterColor: string
{
    case Pink = 'pink';
    case Lime = 'lime';
    case Lilac = 'lilac';
    case Tangerine = 'tangerine';

    /** Couleur d'avatar pour un nouvel invité, en tournant sur la palette. */
    public static function forIndex(int $i): self
    {
        $all = self::cases();

        return $all[$i % count($all)];
    }
}
