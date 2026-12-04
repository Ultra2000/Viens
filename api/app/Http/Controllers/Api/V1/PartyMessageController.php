<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\Rsvp;
use App\Http\Controllers\Controller;
use App\Http\Requests\StorePartyMessageRequest;
use App\Http\Resources\PartyResource;
use App\Models\Party;
use App\Models\PartyMessage;
use App\Support\Push;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;

/**
 * « Envoyer un message à tous » : l'organisateur publie un mot affiché sur la page d'invitation.
 * Les deux actions renvoient la soirée à jour, comme les autres modifications.
 */
class PartyMessageController extends Controller
{
    public function store(StorePartyMessageRequest $request, Party $party): JsonResponse
    {
        $message = $party->messages()->create(['body' => trim($request->validated('body'))]);

        // Les invités qui ont répondu depuis l'app (et ne viennent pas « non ») reçoivent le message.
        Push::send(
            $party->guests()
                ->whereNotNull('user_id')
                ->where(fn ($query) => $query->whereNull('rsvp')->orWhere('rsvp', '!=', Rsvp::No->value))
                ->pluck('user_id')->reject(fn (int $id): bool => $id === $party->user_id),
            "{$party->host->name} · {$party->title}",
            Str::limit($message->body, 140),
            ['href' => "/c/{$party->code}"],
        );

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
