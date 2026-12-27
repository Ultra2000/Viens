<?php

namespace App\Http\Middleware;

use App\Models\Guest;
use App\Models\Party;
use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Écrire dans la discussion ou ajouter une photo demande d'avoir accepté les conditions d'utilisation
 * (App Store et Google Play). L'app envoie l'en-tête une fois qu'elles sont acceptées sur l'appareil ;
 * on retient la date, sur le compte ou sur la réponse de l'invité.
 */
class RequireTerms
{
    public const HEADER = 'X-Terms-Accepted';

    public function handle(Request $request, Closure $next): Response
    {
        $party = $request->route('party');
        $person = $request->user('sanctum') ?? ($party instanceof Party ? Guest::fromRequest($party, $request) : null);

        if ($request->header(self::HEADER) === '1') {
            if (($person instanceof User || $person instanceof Guest) && $person->terms_accepted_at === null) {
                $person->forceFill(['terms_accepted_at' => now()])->save();
            }

            return $next($request);
        }

        abort_unless($person?->terms_accepted_at, Response::HTTP_FORBIDDEN, 'Accepte d’abord les conditions d’utilisation.');

        return $next($request);
    }
}
