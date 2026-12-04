<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\Rsvp;
use App\Http\Controllers\Controller;
use App\Http\Requests\StorePartyMessageRequest;
use App\Http\Resources\PartyResource;
use App\Models\Party;
use App\Models\PartyMessage;
use App\Support\GuestMail;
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

        // Les invités qui ont répondu depuis l'app reçoivent le message : ceux qui ne disent pas « non »,
        // ou seulement ceux qui sont venus pour un remerciement.
        Push::send(
            $party->guests()
                ->whereNotNull('user_id')
                ->when(
                    $request->validated('audience') === 'came',
                    fn ($query) => $query->where('rsvp', Rsvp::Yes->value),
                    fn ($query) => $query->where(fn ($query) => $query->whereNull('rsvp')->orWhere('rsvp', '!=', Rsvp::No->value)),
                )
                ->pluck('user_id')->reject(fn (int $id): bool => $id === $party->user_id),
            "{$party->host->name} · {$party->title}",
            Str::limit($message->body, 140),
            ['href' => "/c/{$party->code}"],
        );

        // Et ceux qui ont laissé leur e-mail en répondant.
        GuestMail::send(
            $party,
            $request->validated('audience') === 'came' ? 'came' : 'all',
            "Un mot de {$party->host->name}",
            [$message->body],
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
