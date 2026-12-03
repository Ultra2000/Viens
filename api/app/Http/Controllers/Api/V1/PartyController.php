<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\StorePartyRequest;
use App\Http\Requests\UpdatePartyRequest;
use App\Http\Resources\PartyResource;
use App\Models\Party;
use App\Support\Activity;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * Les soirées de l'organisateur connecté (écrans « Mes soirées », « Créer », « Gestion »).
 */
class PartyController extends Controller
{
    /** Liste proposée par défaut quand « qui ramène quoi » est activé. */
    private const DEFAULT_ITEMS = ['Chips', 'Dessert', 'Boissons soft', 'Glaçons'];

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
                'guests.item',
                'guests.votes:party_date_options.id',
                'items.guest:id,name',
                'dateOptions' => fn ($query) => $query->withCount('voters'),
                'giftIdeas' => fn ($query) => $query->withCount('voters'),
            ])
            ->get()
            ->sortBy(fn (Party $party): string => ($party->starts_at ?? $party->dateOptions->first()?->starts_at)?->toIso8601String() ?? '9999')
            ->values();

        return PartyResource::collection($parties);
    }

    public function store(StorePartyRequest $request): PartyResource
    {
        $data = $request->validated();

        $party = DB::transaction(function () use ($request, $data): Party {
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
                'description' => $data['description'] ?? null,
                'bring_enabled' => $data['bringEnabled'],
                'kitty_enabled' => $data['kittyEnabled'],
                'kitty_url' => $data['kittyUrl'] ?? null,
            ]);

            if ($data['poll']) {
                $party->dateOptions()->createMany($dates->map(fn (Carbon $date): array => ['starts_at' => $date])->all());
            }

            if ($data['bringEnabled']) {
                $this->createItems($party, $data['items'] ?? self::DEFAULT_ITEMS);
            }

            return $party;
        });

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

        foreach (['bringEnabled' => 'bring_enabled', 'kittyEnabled' => 'kitty_enabled', 'kittyUrl' => 'kitty_url', 'startsAt' => 'starts_at'] as $input => $column) {
            if (array_key_exists($input, $data)) {
                $party->{$column} = $data[$input];
            }
        }

        if (isset($data['startsAt'])) {
            $party->starts_at = Carbon::parse($data['startsAt'])->utc();
        }

        $party->save();

        // « Qui ramène quoi » activé après coup : on part de la liste par défaut.
        if ($party->bring_enabled && ! $party->items()->exists()) {
            $this->createItems($party, self::DEFAULT_ITEMS);
        }

        return new PartyResource($party->loadDetails());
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

    public function destroy(Party $party): Response
    {
        Gate::authorize('delete', $party);

        $party->delete();
        Activity::forget($party->host, "/soiree/{$party->id}");

        return response()->noContent();
    }
}
