<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\StorePartyCoverRequest;
use App\Http\Resources\PartyResource;
use App\Models\Party;
use App\Models\PartyPhoto;
use App\Support\PartyCover;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * La photo de fond de l'affiche. Facultative : sans elle, l'affiche garde sa couleur et son dessin.
 */
class PartyCoverController extends Controller
{
    public function store(StorePartyCoverRequest $request, Party $party): PartyResource
    {
        if (! PartyCover::store($party, $request->file('photo'), $request->integer('x', 50), $request->integer('y', 50))) {
            throw ValidationException::withMessages(['photo' => 'Impossible de lire cette photo. Essaie avec une autre.']);
        }

        return new PartyResource($party->loadDetails());
    }

    public function destroy(Party $party): PartyResource
    {
        Gate::authorize('update', $party);
        PartyCover::remove($party);

        return new PartyResource($party->loadDetails());
    }

    /** Le fichier, par un lien signé donné avec la soirée. */
    public function file(Party $party): StreamedResponse
    {
        $disk = Storage::disk(PartyPhoto::DISK);
        abort_unless($party->cover_path && $disk->exists($party->cover_path), Response::HTTP_NOT_FOUND);

        return $disk->response($party->cover_path, null, [
            'Cache-Control' => 'private, max-age='.PartyPhoto::LINK_WINDOW_SECONDS,
        ]);
    }
}
