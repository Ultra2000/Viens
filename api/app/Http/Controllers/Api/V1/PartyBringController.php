<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreBringItemRequest;
use App\Http\Requests\UpdateBringItemRequest;
use App\Http\Resources\PartyResource;
use App\Models\BringItem;
use App\Models\Party;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

/**
 * « Qui ramène quoi », côté organisateur : il dit ce qu'il faut et en quelle quantité.
 * Chaque action renvoie la soirée à jour.
 */
class PartyBringController extends Controller
{
    public function store(StoreBringItemRequest $request, Party $party): JsonResponse
    {
        $party->items()->create([
            'label' => $request->label(),
            'quantity' => $request->integer('quantity'),
            'position' => (int) $party->items()->max('position') + 1,
        ]);

        return (new PartyResource($party->loadDetails()))
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    public function update(UpdateBringItemRequest $request, Party $party, BringItem $item): PartyResource
    {
        $data = $request->validated();

        if (isset($data['label'])) {
            $item->label = trim($data['label']);
        }
        if (isset($data['quantity'])) {
            $item->quantity = $data['quantity'];
        }
        $item->save();

        return new PartyResource($party->loadDetails());
    }

    /**
     * Retire la ligne, et avec elle les réservations des invités.
     */
    public function destroy(Party $party, BringItem $item): PartyResource
    {
        Gate::authorize('update', $party);

        $item->delete();

        return new PartyResource($party->loadDetails());
    }
}
