<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\PartyResource;
use App\Models\Party;
use App\Support\CodeAttempts;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

/**
 * Le code court d'une soirée, à dire à voix haute.
 * Il ne sert qu'à retrouver le lien (recherche très limitée) ; l'organisateur peut le changer ou le couper.
 */
class PartyCodeController extends Controller
{
    /**
     * « Tu as un code de soirée ? » : renvoie l'identifiant du lien d'invitation.
     */
    public function resolve(Request $request): JsonResponse
    {
        $data = $request->validate(['code' => ['required', 'string', 'max:12']]);
        $ip = (string) $request->ip();
        $wait = CodeAttempts::waitFor($ip);

        if ($wait > 0) {
            $minutes = max(1, (int) ceil($wait / 60));

            throw new ThrottleRequestsException(
                "Trop d’essais. Réessaie dans {$minutes} min, ou demande le lien à l’hôte.",
                null,
                ['Retry-After' => $wait],
            );
        }

        $party = Party::query()->where('code', mb_strtolower(trim($data['code'])))->first();

        if (! $party) {
            CodeAttempts::fail($ip);

            throw ValidationException::withMessages(['code' => 'Aucune soirée avec ce code. Vérifie-le auprès de l’hôte.']);
        }

        return response()->json(['code' => $party->link]);
    }

    /**
     * Un nouveau code (l'ancien ne marche plus), ou le code remis en service.
     */
    public function store(Party $party): PartyResource
    {
        Gate::authorize('update', $party);

        $party->forceFill(['code' => Party::uniqueCode()])->save();

        return new PartyResource($party->loadDetails());
    }

    /**
     * Couper le code : on ne rejoint plus la soirée qu'avec le lien.
     */
    public function destroy(Party $party): PartyResource
    {
        Gate::authorize('update', $party);

        $party->forceFill(['code' => null])->save();

        return new PartyResource($party->loadDetails());
    }
}
