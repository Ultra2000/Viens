<?php

namespace App\Enums;

enum PartyKind: string
{
    case Cremaillere = 'cremaillere';
    case Anniv = 'anniv';
    case Afterwork = 'afterwork';
    case Evjf = 'evjf';
    case Bde = 'bde';
    case Autre = 'autre';
}
