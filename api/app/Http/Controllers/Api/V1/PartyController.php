<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\Rsvp;
use App\Http\Controllers\Controller;
use App\Http\Requests\StorePartyRequest;
use App\Http\Requests\UpdatePartyRequest;
use App\Http\Resources\PartyResource;
use App\Models\BringItem;
use App\Models\Party;
use App\Support\Activity;
use App\Support\Cancellation;
use App\Support\GuestMail;
use App\Support\PartyCover;
use App\Support\PhotoStorage;
use App\Support\Push;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * Les soirées de l'organisateur connecté (écrans « Mes soirées », « Créer », « Gestion »).
 */
class PartyController extends Controller
{
    /** Liste proposée par défaut quand « qui ramène quoi » est activé. */
    /**
     * Les soirées que j'organise et celles où j'ai répondu, de la plus proche à la plus lointaine.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $user = $request->user();

        $parties = Party::query()
            ->where(fn (Builder $query) => $query
                ->whereBelongsTo($user, 'host')
                ->orWhereHas('guests', fn (Builder $guests) => $guests->whereBelongsTo($user)))
            ->with([
                'host',
                'blocks',
                'guests.claims.item:id,label',
                'guests.votes:party_date_options.id',
                'items.claims.guest:id,name,color',
                'items.addedBy:id,name',
                'dateOptions' => fn ($query) => $query->withCount('voters'),
                'giftIdeas' => fn ($query) => $query->withCount('voters'),
            ])
            ->withCount(Party::photoCounts())
            ->get()
            ->sortBy(fn (Party $party): string => ($party->starts_at ?? $party->dateOptions->first()?->starts_at)?->toIso8601String() ?? '9999')
            ->values();

        return PartyResource::collection($parties);
    }

    public function store(StorePartyRequest $request): PartyResource
    {
        $data = $request->validated();

        $source = isset($data['fromPartyId']) ? $request->user()->parties()->findOrFail($data['fromPartyId']) : null;

        $party = DB::transaction(function () use ($request, $data, $source): Party {
            $dates = collect($data['dates'])->map(fn (string $date): Carbon => Carbon::parse($date)->utc())->sort()->values();
            $where = $data['place'] ?? null;

            $party = $request->user()->parties()->create([
                'title' => trim($data['title']),
                'color' => $data['color'],
                'kind' => $data['kind'],
                'starts_at' => $data['poll'] ? null : $dates->first(),
                'place' => $where,
                'city' => $data['city'] ?? $where ?? 'Lieu à préciser',
                'address' => $data['address'] ?? null,
                'address_approval' => $data['addressApproval'] ?? false,
                'description' => $data['description'] ?? null,
                'bring_enabled' => $data['bringEnabled'],
                'kitty_enabled' => $data['kittyEnabled'],
                'kitty_url' => $data['kittyUrl'] ?? null,
                'kitty_phone' => $data['kittyPhone'] ?? null,
                'kitty_network' => $data['kittyNetwork'] ?? null,
                'max_plus_ones' => $data['maxPlusOnes'] ?? 0,
            ]);

            if ($data['poll']) {
                $party->dateOptions()->createMany($dates->map(fn (Carbon $date): array => ['starts_at' => $date])->all());
            }

            // L'organisateur ajoute lui-même ce qu'il faut ramener, avec les quantités.
            if ($data['bringEnabled'] && ! empty($data['items'])) {
                $this->createItems($party, $data['items']);
            }

            if ($source && $data['bringEnabled'] && ($data['copyItems'] ?? false)) {
                $party->items()->createMany($source->items()->get()->map(fn (BringItem $item): array => [
                    'label' => $item->label,
                    'quantity' => $item->quantity,
                    'position' => $item->position,
                ])->all());
            }

            return $party;
        });

        if ($source && ($data['copyCover'] ?? false)) {
            PartyCover::copy($source, $party);
            $party->forceFill(['cover_x' => $data['coverX'] ?? $party->cover_x, 'cover_y' => $data['coverY'] ?? $party->cover_y])->save();
        }

        if ($source && isset($data['reinvite'])) {
            $this->reinvite($source, $party, $data['reinvite']);
        }

        return new PartyResource($party->loadDetails());
    }

    public function show(Party $party): PartyResource
    {
        Gate::authorize('view', $party);

        return new PartyResource($party->loadDetails());
    }

    public function update(UpdatePartyRequest $request, Party $party): PartyResource
    {
        $data = $request->validated();

        $party->fill(collect($data)->only([
            'title', 'color', 'kind', 'place', 'city', 'address', 'description',
        ])->all());

        foreach (['addressApproval' => 'address_approval', 'bringEnabled' => 'bring_enabled', 'kittyEnabled' => 'kitty_enabled', 'kittyUrl' => 'kitty_url', 'kittyPhone' => 'kitty_phone', 'kittyNetwork' => 'kitty_network', 'startsAt' => 'starts_at', 'maxPlusOnes' => 'max_plus_ones', 'coverX' => 'cover_x', 'coverY' => 'cover_y'] as $input => $column) {
            if (array_key_exists($input, $data)) {
                $party->{$column} = $data[$input];
            }
        }

        if (isset($data['startsAt'])) {
            $party->starts_at = Carbon::parse($data['startsAt'])->utc();
        }

        // Fin du sondage : ceux qui ont voté attendent cette date.
        $dateChosen = $party->starts_at !== null && $party->getOriginal('starts_at') === null;
        [$changes, $addressLines] = $this->practicalChanges($party);
        $party->save();

        if ($changes || $addressLines) {
            GuestMail::send($party, 'all', $dateChosen ? 'La date est choisie' : 'Changement de programme', $changes, $addressLines);
            Push::partyChanged($party, $changes, $addressLines !== []);
        }

        return new PartyResource($party->loadDetails());
    }

    /**
     * Ce qui change pour les invités (heure, lieu), à leur envoyer par e-mail et notification. Avant l'enregistrement.
     * L'adresse à part : elle ne part qu'à ceux qui ont le droit de la voir.
     *
     * @return array{list<string>, list<string>}
     */
    private function practicalChanges(Party $party): array
    {
        $lines = [];
        $addressLines = [];

        if ($party->isDirty('starts_at') && $party->starts_at) {
            $lines[] = ($party->getOriginal('starts_at') ? 'Nouvelle date : ' : 'C’est fixé : ').GuestMail::formatDate($party->starts_at).'.';
        }

        if ($party->isDirty(['place', 'city']) && ($party->place || $party->city)) {
            $lines[] = 'Nouveau lieu : '.collect([$party->place, $party->city])->filter()->unique()->join(', ').'.';
        }

        if ($party->isDirty('address') && $party->address) {
            $addressLines[] = 'Adresse : '.$party->address.'.';
        }

        return [$lines, $addressLines];
    }

    /**
     * Prévient les invités de l'ancienne soirée qui ont l'app (ceux venus, ou tous).
     * Les autres n'ont pas de compte : l'organisateur leur partage le lien.
     *
     * @param  'came'|'all'  $who
     */
    private function reinvite(Party $source, Party $party, string $who): void
    {
        $userIds = $source->guests()
            ->whereNotNull('user_id')
            ->when($who === 'came', fn ($query) => $query->where('rsvp', Rsvp::Yes->value))
            ->pluck('user_id')
            ->reject(fn (int $id): bool => $id === $party->user_id);

        Push::send($userIds, "{$party->host->name} remet ça !", "{$party->title} · réponds en un geste", ['href' => "/c/{$party->link}"]);
    }

    /**
     * @param  list<string>  $labels
     */
    private function createItems(Party $party, array $labels): void
    {
        $party->items()->createMany(collect($labels)->map(fn (string $label, int $i): array => [
            'label' => trim($label),
            'position' => $i,
        ])->all());
    }

    /**
     * Supprimer la soirée. Si elle est à venir, ceux qui comptaient venir l'apprennent ;
     * la réponse dit qui reste à prévenir (ni compte, ni e-mail).
     */
    public function destroy(Party $party): JsonResponse
    {
        Gate::authorize('delete', $party);

        $cancellation = Cancellation::of($party);
        $party->delete();
        PhotoStorage::forget($party);
        Activity::forget($party->host, "/soiree/{$party->id}");
        Activity::forgetLink("/c/{$party->link}");

        return response()->json($cancellation->announce());
    }
}
