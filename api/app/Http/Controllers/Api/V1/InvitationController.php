<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\PosterColor;
use App\Enums\Rsvp;
use App\Http\Controllers\Controller;
use App\Http\Requests\RespondToInvitationRequest;
use App\Http\Requests\VoteDatesRequest;
use App\Http\Resources\InvitationResource;
use App\Models\Guest;
use App\Models\Party;
use App\Support\PartyCalendar;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Le lien public d'une soirée (viens.fr/c/<code>), ouvert sans compte.
 *
 * L'invité est reconnu par le jeton renvoyé à sa première réponse,
 * que l'app renvoie ensuite dans l'en-tête X-Guest-Token.
 * Un organisateur connecté qui répond est reconnu par son compte.
 */
class InvitationController extends Controller
{
    public const TOKEN_HEADER = 'X-Guest-Token';

    public function show(Request $request, Party $party): InvitationResource
    {
        $guest = $this->currentGuest($request, $party);

        return new InvitationResource($party->loadDetails(), $party->guests->find($guest?->id));
    }

    /**
     * Répondre ou modifier sa réponse : je viens, peut-être, non, et ce que je ramène.
     */
    public function respond(RespondToInvitationRequest $request, Party $party): JsonResponse
    {
        $data = $request->validated();
        $rsvp = Rsvp::from($data['rsvp']);
        $itemId = $rsvp === Rsvp::Yes ? ($data['itemId'] ?? null) : null;

        [$guest, $token] = DB::transaction(function () use ($request, $party, $data, $rsvp, $itemId): array {
            [$guest, $token] = $this->findOrNewGuest($request, $party, $data['name']);
            $guest->rsvp = $rsvp;
            $guest->save();

            $party->items()->whereBelongsTo($guest)->update(['guest_id' => null]);

            if ($itemId !== null) {
                $taken = $party->items()->whereKey($itemId)->whereNull('guest_id')->update(['guest_id' => $guest->id]);

                if ($taken === 0) {
                    throw ValidationException::withMessages([
                        'itemId' => 'Quelqu’un vient de le prendre. Choisis autre chose !',
                    ]);
                }
            }

            $label = $itemId !== null ? $party->items()->whereKey($itemId)->value('label') : null;
            $guest->update(['note' => $label ? 'Ramène : '.mb_strtolower($label) : null]);

            return [$guest, $token];
        });

        return $this->invitationResponse($party, $guest, $token);
    }

    /**
     * Cocher ses dispos au sondage de dates.
     */
    public function vote(VoteDatesRequest $request, Party $party): JsonResponse
    {
        if (! $party->isPoll()) {
            throw ValidationException::withMessages([
                'optionIds' => 'La date de cette soirée est déjà fixée.',
            ]);
        }

        $data = $request->validated();
        $validIds = $party->dateOptions()->whereKey($data['optionIds'])->pluck('id');

        if ($validIds->count() !== count($data['optionIds'])) {
            throw ValidationException::withMessages([
                'optionIds' => 'Une des dates ne fait pas partie du sondage.',
            ]);
        }

        [$guest, $token] = DB::transaction(function () use ($request, $party, $data, $validIds): array {
            [$guest, $token] = $this->findOrNewGuest($request, $party, $data['name']);
            $guest->save();
            $guest->votes()->sync($validIds);

            return [$guest, $token];
        });

        return $this->invitationResponse($party, $guest, $token);
    }

    /**
     * La soirée en fichier .ics, à ouvrir dans l'agenda du téléphone. Seulement une fois la date fixée.
     */
    public function calendar(Party $party): Response
    {
        abort_if($party->starts_at === null, Response::HTTP_NOT_FOUND, 'La date n’est pas encore fixée.');

        $calendar = new PartyCalendar($party);

        return response($calendar->render(), Response::HTTP_OK, [
            'Content-Type' => 'text/calendar; charset=utf-8',
            'Content-Disposition' => 'inline; filename="'.$calendar->filename().'"',
        ]);
    }

    /**
     * L'invité qui fait la requête : par son jeton, sinon par son compte s'il est connecté.
     */
    private function currentGuest(Request $request, Party $party): ?Guest
    {
        $byToken = Guest::findByToken($party, $request->header(self::TOKEN_HEADER));

        if ($byToken) {
            return $byToken;
        }

        $user = $request->user('sanctum');

        return $user ? $party->guests()->whereBelongsTo($user)->first() : null;
    }

    /**
     * Retrouve l'invité, ou en prépare un nouveau avec son jeton (renvoyé une seule fois).
     *
     * @return array{0: Guest, 1: string|null}
     */
    private function findOrNewGuest(Request $request, Party $party, string $name): array
    {
        $guest = $this->currentGuest($request, $party);
        $token = null;

        if (! $guest) {
            $guest = $party->guests()->make([
                'color' => PosterColor::forIndex($party->guests()->count())->value,
            ]);
            $guest->user()->associate($request->user('sanctum'));
            $token = $guest->issueToken();
        }

        $guest->name = trim($name);

        return [$guest, $token];
    }

    private function invitationResponse(Party $party, Guest $guest, ?string $token): JsonResponse
    {
        $party->loadDetails();

        return response()->json([
            'guestToken' => $token,
            'invitation' => new InvitationResource($party, $party->guests->find($guest->id)),
        ], $token ? Response::HTTP_CREATED : Response::HTTP_OK);
    }
}
