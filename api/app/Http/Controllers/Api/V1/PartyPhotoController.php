<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\PosterColor;
use App\Http\Controllers\Controller;
use App\Http\Requests\StorePartyPhotoRequest;
use App\Http\Resources\PartyPhotoResource;
use App\Models\Guest;
use App\Models\Party;
use App\Models\PartyPhoto;
use App\Models\Report;
use App\Support\Activity;
use App\Support\Moderation;
use App\Support\PhotoStorage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Les photos de la soirée.
 *
 * Avec le lien (sans compte) : tout le monde voit la galerie et ajoute ses photos ;
 * chacun peut retirer les siennes. L'organisateur, connecté, peut tout retirer et
 * choisir les photos de l'album souvenir.
 */
class PartyPhotoController extends Controller
{
    /**
     * La galerie, des plus récentes aux plus anciennes. Avec ?album=1 : l'album souvenir seul,
     * dans l'ordre de la soirée.
     */
    public function index(Request $request, Party $party): JsonResponse
    {
        [$guest, $isHost] = $this->viewer($request, $party);
        $album = $request->boolean('album');
        $photos = Moderation::visibleTo($guest, $party->photos(), Report::PHOTO)
            ->when($album, fn ($query) => $query->where('in_album', true)->oldest()->oldest('id'), fn ($query) => $query->latest()->latest('id'))
            ->get();

        return response()->json([
            // L'organisateur peut aller gérer la galerie de sa soirée.
            'partyId' => $isHost ? $party->id : null,
            'title' => $party->title,
            'color' => $party->color->value,
            'kind' => $party->kind->value,
            'cover' => $party->cover(),
            'at' => $party->starts_at?->toIso8601String(),
            'shareUrl' => $party->shareUrl(),
            'albumCount' => $album ? $photos->count() : $photos->where('in_album', true)->count(),
            'canAdd' => $party->hasStarted(),
            // Les photos hors album sont effacées ce jour-là (un an après la soirée).
            'expiresAt' => $party->photosExpireAt()?->toIso8601String(),
            // Ceux qui ont partagé le plus en premier.
            'authors' => $photos->countBy('author_name')->sortDesc()->keys(),
            'muted' => Moderation::mutedBy($guest),
            'photos' => $photos->map(fn (PartyPhoto $photo): PartyPhotoResource => new PartyPhotoResource($photo, $guest, $isHost)),
        ]);
    }

    public function store(StorePartyPhotoRequest $request, Party $party): JsonResponse
    {
        if (! $party->hasStarted()) {
            throw ValidationException::withMessages(['photo' => 'Les photos s’ajoutent une fois la soirée commencée.']);
        }

        [$guest, $isHost] = $this->viewer($request, $party);
        $name = $isHost ? $party->host->name : ($guest->name ?? trim((string) $request->validated('name')));

        if ($name === '') {
            throw ValidationException::withMessages(['name' => 'Dis-nous ton prénom.']);
        }

        $this->ensureRoom($party, $guest, $isHost);

        $photo = $party->photos()->make([
            ...PhotoStorage::store($party, $request->file('photo')),
            'by_host' => $isHost,
            'author_name' => $name,
            'author_color' => $isHost ? 'lime' : ($guest->color ?? PosterColor::forIndex(crc32(mb_strtolower($name)))->value),
        ]);
        $photo->guest()->associate($guest);
        $photo->save();

        if (! $isHost) {
            Activity::photosAdded($party, $photo, $guest);
        }

        return (new PartyPhotoResource($photo, $guest, $isHost))->response()->setStatusCode(Response::HTTP_CREATED);
    }

    /**
     * Le lien circule : sans plafond, n'importe qui pourrait remplir le serveur.
     */
    private function ensureRoom(Party $party, ?Guest $guest, bool $isHost): void
    {
        $full = match (true) {
            $party->photos()->count() >= PartyPhoto::MAX_PER_PARTY => 'La galerie est pleine ('.PartyPhoto::MAX_PER_PARTY.' photos).',
            $isHost => null,
            $guest !== null => $party->photos()->whereBelongsTo($guest)->count() >= PartyPhoto::MAX_PER_GUEST
                ? 'Tu as déjà ajouté '.PartyPhoto::MAX_PER_GUEST.' photos, c’est le maximum.'
                : null,
            default => $party->photos()->whereNull('guest_id')->where('by_host', false)->count() >= PartyPhoto::MAX_UNKNOWN
                ? 'Réponds d’abord à l’invitation pour ajouter d’autres photos.'
                : null,
        };

        if ($full) {
            throw ValidationException::withMessages(['photo' => $full]);
        }
    }

    /**
     * Retirer une photo : la sienne, ou n'importe laquelle pour l'organisateur.
     */
    public function destroy(Request $request, Party $party, PartyPhoto $photo): Response
    {
        [$guest, $isHost] = $this->viewer($request, $party);

        abort_unless($isHost || ($guest && $photo->guest_id === $guest->id), Response::HTTP_FORBIDDEN, 'Tu ne peux retirer que tes photos.');

        $photo->delete();

        return response()->noContent();
    }

    /**
     * L'organisateur choisit les photos de l'album souvenir (toutes les autres en sortent).
     */
    public function album(Request $request, Party $party): JsonResponse
    {
        Gate::authorize('update', $party);

        $data = $request->validate([
            'photoIds' => ['present', 'array', 'max:500'],
            'photoIds.*' => ['string'],
        ]);

        $party->photos()->update(['in_album' => false]);
        $count = $party->photos()->whereKey($data['photoIds'])->update(['in_album' => true]);

        return response()->json(['inAlbum' => $count]);
    }

    /**
     * Le fichier de la photo. Son identifiant n'est connu que de ceux qui voient la galerie.
     */
    public function file(PartyPhoto $photo): StreamedResponse
    {
        return $this->send($photo->path);
    }

    public function thumb(PartyPhoto $photo): StreamedResponse
    {
        return $this->send($photo->thumb_path ?? $photo->path);
    }

    private function send(string $path): StreamedResponse
    {
        abort_unless(Storage::disk(PartyPhoto::DISK)->exists($path), Response::HTTP_NOT_FOUND);

        return Storage::disk(PartyPhoto::DISK)->response($path, null, [
            // Gardée en cache sur l'appareil seulement, le temps que son lien signé reste le même.
            'Cache-Control' => 'private, max-age='.PartyPhoto::LINK_WINDOW_SECONDS,
        ]);
    }

    /**
     * @return array{0: Guest|null, 1: bool}
     */
    private function viewer(Request $request, Party $party): array
    {
        $isHost = $request->user('sanctum')?->id === $party->user_id;

        return [$isHost ? null : Guest::fromRequest($party, $request), $isHost];
    }
}
