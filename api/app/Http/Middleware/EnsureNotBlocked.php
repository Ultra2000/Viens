<?php

namespace App\Http\Middleware;

use App\Models\Party;
use App\Models\PartyBlock;
use App\Models\User;
use Closure;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Une personne bloquée par l'organisateur n'ouvre plus la soirée : ni l'invitation, ni la discussion, ni les photos.
 * Ce qu'a créé quelqu'un que l'éditeur a exclu (soirée, tirage, liste, cadeau commun) ne s'ouvre plus pour personne.
 */
class EnsureNotBlocked
{
    public function handle(Request $request, Closure $next): Response
    {
        $party = $request->route('party');

        foreach (['party', 'giftExchange', 'wishlist', 'pot'] as $name) {
            $owned = $request->route($name);

            abort_if(
                $owned instanceof Model && User::query()->whereKey($owned->getAttribute('user_id'))->whereNotNull('suspended_at')->exists(),
                Response::HTTP_FORBIDDEN,
                'Cette page n’est plus disponible.',
            );
        }

        abort_if(
            $party instanceof Party && PartyBlock::concerns($party, $request),
            Response::HTTP_FORBIDDEN,
            'Tu n’as plus accès à cette soirée.',
        );

        return $next($request);
    }
}
