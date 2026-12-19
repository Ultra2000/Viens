<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\Guest;
use App\Models\Party;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

/**
 * L'invité qui a répondu et ouvre l'app : sa réponse est rattachée à un compte, pour recevoir
 * les notifications et retrouver la soirée dans « Mes soirées ».
 *
 * - Sans session : un compte « appareil » est créé avec le prénom de sa réponse, et son jeton renvoyé.
 * - Connecté : sa réponse (donnée sur le web, par exemple) rejoint son compte, sans nouveau jeton.
 *
 * Le jeton d'invité prouve seulement qu'on a répondu : il ne donne jamais accès à un compte déjà rattaché.
 */
class GuestAccountController extends Controller
{
    public function store(Request $request, Party $party): JsonResponse
    {
        $viewer = $request->user('sanctum');

        [$user, $token] = DB::transaction(function () use ($request, $party, $viewer): array {
            $found = Guest::findByToken($party, $request->header(InvitationController::TOKEN_HEADER))
                ?? abort(Response::HTTP_FORBIDDEN, 'Réponds d’abord à l’invitation.');
            // Deux demandes en même temps ne doivent pas créer deux comptes.
            $guest = Guest::query()->lockForUpdate()->findOrFail($found->id);

            if ($viewer && $guest->user_id === $viewer->id) {
                return [$viewer, null];
            }

            abort_if($guest->user && ! $guest->user->isAbandoned(), Response::HTTP_CONFLICT, 'Cette réponse est déjà rattachée à un compte.');
            abort_if(
                $viewer && ($party->user_id === $viewer->id || $party->guests()->whereBelongsTo($viewer)->exists()),
                Response::HTTP_CONFLICT,
                'Ton compte participe déjà à cette soirée.',
            );

            $user = $viewer ?? User::create(['name' => $guest->name]);
            $guest->user()->associate($user)->save();

            return [$user, $viewer ? null : $user->createToken('app')->plainTextToken];
        });

        return response()->json([
            'token' => $token,
            'user' => new UserResource($user),
        ], $token ? Response::HTTP_CREATED : Response::HTTP_OK);
    }
}
