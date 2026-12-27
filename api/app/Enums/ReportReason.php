<?php

namespace App\Enums;

/** Pourquoi on signale un message ou une photo. */
enum ReportReason: string
{
    case Abuse = 'abuse';
    case Shocking = 'shocking';
    case Consent = 'consent';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::Abuse => 'insultes ou harcèlement',
            self::Shocking => 'contenu choquant',
            self::Consent => 'photo publiée sans accord',
            self::Other => 'autre raison',
        };
    }
}
