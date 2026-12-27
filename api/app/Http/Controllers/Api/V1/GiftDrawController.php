<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateGiftWishesRequest;
use App\Http\Resources\GiftDrawResource;
use App\Models\GiftExchange;
use App\Models\GiftParticipant;
use App\Support\Activity;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Le lien de groupe d'un tirage (kichill.com/t/<code>), ouvert sans compte.
 *
 * Chacun se reconnaît dans la liste (« C'est moi »), ou ouvre son lien personnel (?p=<clé>).
 * Son appareil reçoit alors un jeton, renvoyé ensuite dans l'en-tête X-Gift-Token.
 * Un prénom pris est verrouillé sur cet appareil : seul le lien personnel ou l'organisateur peut le libérer.
 * L'organisateur est reconnu par son compte.
 */
class GiftDrawController extends Controller
{
    public const TOKEN_HEADER = 'X-Gift-Token';

    public function show(Request $request, GiftExchange $giftExchange): GiftDrawResource
    {
        return $this->view($giftExchange, $this->currentParticipant($request, $giftExchange));
    }

    /**
     * « C'est moi, Sarah » : réserve ce prénom pour cet appareil.
     * Avec la clé du lien personnel, le prénom est réservé même si quelqu'un l'avait pris avant.
     */
    public function claim(Request $request, GiftExchange $giftExchange): JsonResponse
    {
        $data = $request->validate([
            'participantId' => ['required_without:key', 'integer'],
            'key' => ['sometimes', 'string', 'max:32'],
        ]);
        $key = $data['key'] ?? null;
        $user = $request->user('sanctum');
        $current = $this->currentParticipant($request, $giftExchange);

        if ($current && ! ($key && hash_equals((string) $current->personal_key, $key))) {
            throw ValidationException::withMessages([
                'participantId' => 'Tu fais déjà partie de ce tirage sur cet appareil.',
            ]);
        }

        [$participant, $token] = DB::transaction(function () use ($giftExchange, $data, $key, $user): array {
            $participant = $key
                ? $giftExchange->participants()->where('personal_key', $key)->lockForUpdate()->first()
                : $giftExchange->participants()->whereKey($data['participantId'])->lockForUpdate()->first();

            if (! $participant) {
                throw ValidationException::withMessages([
                    'participantId' => $key
                        ? 'Ce lien personnel n’est plus valable. Demande-le à l’organisateur.'
                        : 'Ce prénom ne fait pas partie du tirage.',
                ]);
            }

            if ($participant->isClaimed() && ! $key) {
                throw ValidationException::withMessages([
                    'participantId' => 'Quelqu’un a déjà choisi ce prénom. Si c’est une erreur, demande à l’organisateur.',
                ]);
            }

            $token = $participant->claim();
            // Connecté : le tirage rejoint son compte, pour recevoir les relances et le retrouver ailleurs.
            $participant->user()->associate($user);
            $participant->save();

            return [$participant, $token];
        });

        return response()->json([
            'participantToken' => $token,
            'draw' => $this->view($giftExchange, $participant),
        ], Response::HTTP_CREATED);
    }

    /**
     * « Appuie pour ouvrir » : découvre à qui on offre. Compté dans le suivi de l'organisateur.
     */
    public function reveal(Request $request, GiftExchange $giftExchange): GiftDrawResource
    {
        $participant = $this->participantOrFail($request, $giftExchange);

        if ($participant->revealed_at === null) {
            $participant->revealed_at = now();
            $participant->save();
            Activity::drawRevealed($giftExchange, $participant);
        }

        return $this->view($giftExchange, $participant);
    }

    public function wishes(UpdateGiftWishesRequest $request, GiftExchange $giftExchange): GiftDrawResource
    {
        $participant = $this->participantOrFail($request, $giftExchange);
        $wishes = collect($request->validated('wishes'))
            ->map(fn (string $wish): string => trim($wish))
            ->filter()
            ->unique(fn (string $wish): string => mb_strtolower($wish))
            ->values()
            ->all();

        $hadWishes = $participant->wishList() !== [];
        $participant->update(['wishes' => $wishes]);

        // Seulement la première fois : chaque envie ajoutée ensuite ne mérite pas une ligne.
        if (! $hadWishes && $wishes !== []) {
            Activity::drawWishes($giftExchange, $participant);
        }

        return $this->view($giftExchange, $participant);
    }

    private function currentParticipant(Request $request, GiftExchange $exchange): ?GiftParticipant
    {
        $byToken = GiftParticipant::findByToken($exchange, $request->header(self::TOKEN_HEADER));

        if ($byToken) {
            return $byToken;
        }

        $user = $request->user('sanctum');

        return $user ? $exchange->participants()->whereBelongsTo($user)->first() : null;
    }

    private function participantOrFail(Request $request, GiftExchange $exchange): GiftParticipant
    {
        return $this->currentParticipant($request, $exchange)
            ?? abort(Response::HTTP_FORBIDDEN, 'Dis-nous d’abord qui tu es dans la liste.');
    }

    private function view(GiftExchange $exchange, ?GiftParticipant $me): GiftDrawResource
    {
        $exchange->load(['host', 'party', 'participants']);
        $me = $me ? $exchange->participants->find($me->id)?->load('recipient') : null;

        return new GiftDrawResource($exchange, $me);
    }
}
