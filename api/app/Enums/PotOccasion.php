<?php

namespace App\Enums;

/** L'occasion d'un cadeau commun sans soirée : elle choisit le dessin de l'affiche. */
enum PotOccasion: string
{
    case Anniversaire = 'anniversaire';
    case Depart = 'depart';
    case Naissance = 'naissance';
    case Mariage = 'mariage';
    case Autre = 'autre';
}
