<?php

namespace App\Enums;

/**
 * La devise des montants d'une cagnotte, d'un tirage ou d'une liste d'envies.
 * Fixée à la création d'après l'organisateur : tout le monde voit la même, sans conversion.
 * Les mêmes devises sont décrites dans l'app (src/data/money.ts).
 */
enum Currency: string
{
    case Euro = 'EUR';
    case CfaWest = 'XOF';
    case CfaCentral = 'XAF';
    case CanadianDollar = 'CAD';
    case SwissFranc = 'CHF';
    case Pound = 'GBP';
    case UsDollar = 'USD';

    public function symbol(): string
    {
        return match ($this) {
            self::Euro => '€',
            self::CfaWest, self::CfaCentral => 'F CFA',
            self::CanadianDollar => '$ CA',
            self::SwissFranc => 'CHF',
            self::Pound => '£',
            self::UsDollar => '$ US',
        };
    }

    /** « 5 000 F CFA » */
    public function format(int $amount): string
    {
        return number_format($amount, 0, ',', "\u{00A0}").' '.$this->symbol();
    }

    /** Participation ou budget par personne, au plus. */
    public function maxAmount(): int
    {
        return match ($this) {
            self::CfaWest, self::CfaCentral => 1_000_000,
            default => 1_000,
        };
    }

    /** Objectif d'une cagnotte ou prix d'un cadeau, au plus. */
    public function maxTotal(): int
    {
        return match ($this) {
            self::CfaWest, self::CfaCentral => 100_000_000,
            default => 100_000,
        };
    }
}
