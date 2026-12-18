<?php

namespace App\Support;

use Illuminate\Support\Facades\Cache;

/**
 * Limite stricte de la recherche par code court : seuls les échecs comptent.
 * Par adresse IP : 10 essais ratés, puis une attente qui double à chaque nouvel échec (1 min, 2 min, 4 min… jusqu'à 24 h).
 * Au total, toutes IP confondues : 300 échecs par heure, au-delà la recherche se met en pause.
 */
class CodeAttempts
{
    public const FREE_FAILURES = 10;

    public const MAX_DELAY = 86400;

    public const GLOBAL_FAILURES_PER_HOUR = 300;

    /**
     * Secondes à attendre avant le prochain essai (0 : on peut essayer).
     */
    public static function waitFor(string $ip): int
    {
        if ((int) Cache::get(self::globalKey(), 0) >= self::GLOBAL_FAILURES_PER_HOUR) {
            return 3600 - now()->minute * 60 - now()->second;
        }

        /** @var array{count: int, last: int}|null $state */
        $state = Cache::get(self::ipKey($ip));

        if (! $state || $state['count'] < self::FREE_FAILURES) {
            return 0;
        }

        return max(0, $state['last'] + self::delay($state['count']) - now()->getTimestamp());
    }

    public static function fail(string $ip): void
    {
        /** @var array{count: int, last: int} $state */
        $state = Cache::get(self::ipKey($ip), ['count' => 0, 'last' => 0]);

        Cache::put(self::ipKey($ip), ['count' => $state['count'] + 1, 'last' => now()->getTimestamp()], self::MAX_DELAY);

        Cache::add(self::globalKey(), 0, 3600);
        Cache::increment(self::globalKey());
    }

    /**
     * Attente après le n-ième échec : 1 min au 10e, puis le double à chaque fois.
     */
    public static function delay(int $failures): int
    {
        if ($failures < self::FREE_FAILURES) {
            return 0;
        }

        return (int) min(60 * 2 ** ($failures - self::FREE_FAILURES), self::MAX_DELAY);
    }

    private static function ipKey(string $ip): string
    {
        return 'party-code-failures:'.$ip;
    }

    private static function globalKey(): string
    {
        return 'party-code-failures:all:'.now()->format('YmdH');
    }
}
