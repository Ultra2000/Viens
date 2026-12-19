<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\PosterColor;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreGiftExchangeRequest;
use App\Http\Resources\GiftExchangeResource;
use App\Models\GiftExchange;
use App\Models\GiftParticipant;
use App\Support\Activity;
use App\Support\GiftDraw;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

/**
 * Les tirages de cadeaux de l'organisateur : préparer et lancer, suivre, supprimer.
 */
class GiftExchangeController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $exchanges = GiftExchange::query()
            ->whereBelongsTo($request->user(), 'host')
            ->with(['host', 'party', 'participants', 'exclusions'])
            ->latest()
            ->get();

        return GiftExchangeResource::collection($exchanges);
    }

    /**
     * Crée le tirage et tire au sort tout de suite : il n'y a pas de brouillon.
     */
    public function store(StoreGiftExchangeRequest $request): JsonResponse
    {
        $data = $request->validated();
        $user = $request->user();

        $exchange = DB::transaction(function () use ($request, $data, $user): GiftExchange {
            $exchange = $user->giftExchanges()->create([
                'title' => trim($data['title']),
                'theme' => $data['theme'],
                'budget' => $data['budget'] ?? null,
                'currency' => $request->currency(),
                'party_id' => $data['partyId'] ?? null,
                'exchange_at' => isset($data['exchangeAt']) && ! isset($data['partyId'])
                    ? Carbon::parse($data['exchangeAt'])->utc()
                    : null,
            ]);

            $byKey = [];
            foreach ($request->participantNames() as $i => $name) {
                $participant = $exchange->participants()->make([
                    'name' => $name,
                    'color' => PosterColor::forIndex($i)->value,
                    'position' => $i,
                ]);

                // L'organisateur est reconnu par son compte : pas besoin de dire « c'est moi ».
                if ($i === 0 && $request->boolean('hostTakesPart')) {
                    $participant->user()->associate($user);
                    $participant->claimed_at = now();
                }

                $participant->save();
                $byKey[StoreGiftExchangeRequest::key($name)] = $participant;
            }

            $pairs = [];
            foreach ($data['exclusions'] ?? [] as [$a, $b]) {
                $pair = [$byKey[StoreGiftExchangeRequest::key($a)]->id, $byKey[StoreGiftExchangeRequest::key($b)]->id];
                $exchange->exclusions()->create(['first_id' => $pair[0], 'second_id' => $pair[1]]);
                $pairs[] = $pair;
            }

            $assignment = GiftDraw::assign(array_map(fn (GiftParticipant $p): int => $p->id, array_values($byKey)), $pairs);

            if ($assignment === null) {
                throw ValidationException::withMessages([
                    'exclusions' => 'Avec ces exclusions, aucun tirage n’est possible. Retires-en une ou ajoute quelqu’un.',
                ]);
            }

            foreach ($byKey as $participant) {
                $participant->recipient_id = $assignment[$participant->id];
                $participant->save();
            }

            return $exchange;
        });

        return (new GiftExchangeResource($exchange->loadDetails()))
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    public function show(GiftExchange $giftExchange): GiftExchangeResource
    {
        Gate::authorize('view', $giftExchange);

        return new GiftExchangeResource($giftExchange->loadDetails());
    }

    /**
     * Libère un prénom pris par erreur (ou par quelqu'un d'autre) : il redevient libre dans la liste,
     * et son lien personnel le reprend directement.
     */
    public function release(GiftExchange $giftExchange, int $participant): GiftExchangeResource
    {
        Gate::authorize('update', $giftExchange);

        $target = $giftExchange->participants()->findOrFail($participant);
        $target->release();
        $target->save();

        return new GiftExchangeResource($giftExchange->loadDetails());
    }

    public function destroy(GiftExchange $giftExchange): Response
    {
        Gate::authorize('delete', $giftExchange);

        $giftExchange->delete();
        Activity::forget($giftExchange->host, "/tirage/{$giftExchange->id}");
        Activity::forgetLink("/t/{$giftExchange->code}");

        return response()->noContent();
    }
}
