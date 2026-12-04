<?php

namespace App\Enums;

/** L'occasion d'une liste d'envies : elle choisit le dessin de l'affiche. */
enum WishlistOccasion: string
{
    case Anniversaire = 'anniversaire';
    case Noel = 'noel';
    case Naissance = 'naissance';
    case Mariage = 'mariage';
    case Autre = 'autre';
}
