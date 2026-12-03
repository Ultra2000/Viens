<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\StorePartyMessageRequest;
use App\Http\Resources\PartyResource;
use App\Models\Party;
use App\Models\PartyMessage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

/**
 * « Envoyer un message à tous » : l'organisateur publie un mot affiché sur la page d'invitation.
 * Les deux actions renvoient la soirée à jour, comme les autres modifications.
 */
class PartyMessageController extends Controller
{
    public function store(StorePartyMessageRequest $request, Party $party): JsonResponse
    {
        $party->messages()->create(['body' => trim($request->validated('body'))]);

        return (new PartyResource($party->loadDetails()))
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    public function destroy(Party $party, PartyMessage $message): PartyResource
    {
        Gate::authorize('update', $party);

        $message->delete();

        return new PartyResource($party->loadDetails());
    }
}
