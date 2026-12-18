<?php

namespace App\Models\Concerns;

use App\Models\Party;
use App\Support\CodeAttempts;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Exceptions\ThrottleRequestsException;

/**
 * Un lien partagé (tirage, liste d'envies, cadeau commun) porté par la colonne `code`.
 * Les nouveaux liens sont longs et aléatoires (impossibles à deviner).
 * Les anciens codes courts marchent encore, mais derrière la limite stricte des essais ratés.
 *
 * @mixin Model
 */
trait HasShareLink
{
    public static function bootHasShareLink(): void
    {
        static::creating(function (Model $model): void {
            $model->code ??= static::newShareLink();
        });
    }

    public static function newShareLink(): string
    {
        do {
            $link = Party::newLink();
        } while (static::query()->where('code', $link)->exists());

        return $link;
    }

    /**
     * Retrouve le lien partagé. Un code court (ancien lien) passe par la limite des essais :
     * trop d'échecs depuis la même adresse, ou au total, et on attend.
     *
     * @param  mixed  $value
     * @param  string|null  $field
     */
    public function resolveRouteBinding($value, $field = null): ?Model
    {
        if ($field !== 'code') {
            return parent::resolveRouteBinding($value, $field);
        }

        $value = mb_strtolower((string) $value);

        if (strlen($value) >= Party::LINK_LENGTH) {
            return static::query()->where('code', $value)->first();
        }

        $ip = (string) request()->ip();
        $wait = CodeAttempts::waitFor($ip);

        if ($wait > 0) {
            $minutes = max(1, (int) ceil($wait / 60));

            throw new ThrottleRequestsException("Trop d’essais. Réessaie dans {$minutes} min, ou demande le lien.", null, ['Retry-After' => $wait]);
        }

        $model = static::query()->where('code', $value)->first();

        if (! $model) {
            CodeAttempts::fail($ip);
        }

        return $model;
    }
}
