<?php

namespace App\Enums;

/** Thèmes d'un tirage de cadeaux : changent le titre proposé et les couleurs. */
enum GiftTheme: string
{
    case Noel = 'noel';
    case Bureau = 'bureau';
    case Coloc = 'coloc';
    case Libre = 'libre';
}
