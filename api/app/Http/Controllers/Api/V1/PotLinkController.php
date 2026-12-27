<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\PosterColor;
use App\Http\Controllers\Controller;
use App\Http\Requests\ContributeToPotRequest;
use App\Http\Resources\PotViewResource;
use App\Models\Pot;
use App\Models\PotContribution;
use App\Support\Activity;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * Le lien d'un cadeau commun (kichill.com/k/<code>), ouvert sans compte.
 *
 * À sa première participation, l'appareil reçoit un jeton, renvoyé ensuite dans l'en-tête
 * X-Pot-Token : c'est ce qui permet de changer son vote ou son montant. Une personne connectée
 * est aussi reconnue par son compte.
 */
class PotLinkController extends Controller
{
    public const TOKEN_HEADER = 'X-Pot-Token';

    public function show(Request $request, Pot $pot): PotViewResource
    {
        $token = $request->header(self::TOKEN_HEADER);
        $user = $request->user('sanctum');

        return new PotViewResource($pot->loadDetails(), PotContribution::findFor($pot, $token, $user), $user);
    }

    /**
     * Rejoindre (prénom), voter pour une idée et/ou dire combien je mets (0 = je ne mets plus rien).
     */
    public function contribute(ContributeToPotRequest $request, Pot $pot): JsonResponse
    {
        $data = $request->validated();
        $user = $request->user('sanctum');
        $token = $request->header(self::TOKEN_HEADER);
        $me = PotContribution::findFor($pot, $token, $user);

        if (! $me) {
            $name = trim((string) ($data['name'] ?? ''));
            if ($name === '') {
                throw ValidationException::withMessages(['name' => 'Donne ton prénom pour participer.']);
            }

            $token = $token ?: PotContribution::newToken();
            $me = new PotContribution([
                'name' => $name,
                'color' => PosterColor::forIndex($pot->contributions()->count() + 1)->value,
            ]);
            $me->pot()->associate($pot);
            $me->token_hash = PotContribution::hashToken($token);
            $me->user_id = $user?->id;
        } elseif (isset($data['name']) && trim($data['name']) !== '') {
            $me->name = trim($data['name']);
        }

        $votedFor = null;
        $amountChanged = false;

        if (array_key_exists('ideaId', $data)) {
            if ($pot->ideas()->whereNotNull('chosen_at')->exists()) {
                throw ValidationException::withMessages(['ideaId' => 'Le cadeau est déjà choisi : les votes sont fermés.']);
            }

            if ($data['ideaId'] !== null && ! $pot->ideas()->whereKey($data['ideaId'])->exists()) {
                throw ValidationException::withMessages(['ideaId' => 'Cette idée n’existe plus.']);
            }

            if ($me->pot_idea_id !== $data['ideaId']) {
                $votedFor = $data['ideaId'];
            }
            $me->pot_idea_id = $data['ideaId'];
        }

        if (array_key_exists('amount', $data)) {
            $amount = $data['amount'] ?: null;
            $amountChanged = $me->amount !== $amount;
            $me->amount = $amount;
        }

        $me->save();

        if ($votedFor !== null) {
            Activity::potVote($pot, $me, $me->idea()->first());
        }
        if ($amountChanged) {
            Activity::potAmount($pot, $me);
        }

        return response()->json([
            'potToken' => $token,
            'pot' => new PotViewResource($pot->loadDetails(), $me->refresh(), $user),
        ]);
    }
}
