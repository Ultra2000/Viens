<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdatePartyGiftRequest;
use App\Http\Resources\PartyResource;
use App\Models\GiftIdea;
use App\Models\Party;
use App\Rules\Respectful;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Le cadeau commun, côté organisateur : réglages, idées, idée retenue.
 * Chaque action renvoie la soirée à jour, comme les autres modifications.
 */
class PartyGiftController extends Controller
{
    public function update(UpdatePartyGiftRequest $request, Party $party): PartyResource
    {
        $data = $request->validated();

        foreach (['enabled' => 'gift_enabled', 'for' => 'gift_for', 'goal' => 'gift_goal', 'surprise' => 'gift_surprise', 'url' => 'gift_url', 'payPhone' => 'gift_phone', 'payNetwork' => 'gift_network'] as $input => $column) {
            if (array_key_exists($input, $data)) {
                $party->{$column} = is_string($data[$input]) ? (trim($data[$input]) ?: null) : $data[$input];
            }
        }

        $party->gift_currency = $request->currency();

        // Les montants déjà déclarés l'ont été dans l'ancienne devise.
        if ($party->isDirty('gift_currency') && $party->guests()->where('gift_amount', '>', 0)->exists()) {
            throw ValidationException::withMessages(['currency' => 'Quelqu’un participe déjà : la devise ne peut plus changer.']);
        }

        // La clé du lien des complices est créée une fois pour toutes.
        if ($party->gift_enabled && $party->gift_key === null) {
            $party->gift_key = Str::lower(Str::random(16));
        }

        DB::transaction(function () use ($party, $data): void {
            $party->save();

            if (array_key_exists('chosenIdeaId', $data)) {
                $party->giftIdeas()->update(['chosen_at' => null]);

                if ($data['chosenIdeaId'] !== null) {
                    $party->giftIdeas()->whereKey($data['chosenIdeaId'])->update(['chosen_at' => now()]);
                }
            }
        });

        return new PartyResource($party->loadDetails());
    }

    public function storeIdea(Request $request, Party $party): JsonResponse
    {
        Gate::authorize('update', $party);

        $label = trim((string) $request->validate([
            'label' => ['required', 'string', new Respectful, 'max:60'],
        ], [
            'label.required' => 'Écris ton idée.',
            'label.max' => 'L’idée est trop longue (60 caractères maximum).',
        ])['label']);

        $ideas = $party->giftIdeas()->pluck('label');

        if ($ideas->count() >= GiftIdea::MAX_PER_PARTY) {
            throw ValidationException::withMessages(['label' => 'Pas plus de '.GiftIdea::MAX_PER_PARTY.' idées.']);
        }

        if ($ideas->contains(fn (string $existing): bool => mb_strtolower($existing) === mb_strtolower($label))) {
            throw ValidationException::withMessages(['label' => 'Cette idée est déjà dans la liste.']);
        }

        $party->giftIdeas()->create(['label' => $label]);

        return (new PartyResource($party->loadDetails()))
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    public function destroyIdea(Party $party, GiftIdea $giftIdea): PartyResource
    {
        Gate::authorize('update', $party);

        $giftIdea->delete();

        return new PartyResource($party->loadDetails());
    }
}
