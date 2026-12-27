<?php

namespace App\Http\Middleware;

use App\Models\Party;
use App\Models\PartyBlock;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Une personne bloquée par l'organisateur n'ouvre plus la soirée : ni l'invitation, ni la discussion, ni les photos.
 */
class EnsureNotBlocked
{
    public function handle(Request $request, Closure $next): Response
    {
        $party = $request->route('party');

        abort_if(
            $party instanceof Party && PartyBlock::concerns($party, $request),
            Response::HTTP_FORBIDDEN,
            'Tu n’as plus accès à cette soirée.',
        );

        return $next($request);
    }
}
