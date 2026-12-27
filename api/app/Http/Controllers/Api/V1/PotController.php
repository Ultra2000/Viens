<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\StorePotRequest;
use App\Http\Resources\PotResource;
use App\Models\Pot;
use App\Rules\Respectful;
use App\Support\Activity;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

/**
 * Les cadeaux communs sans soirée, côté organisateur : créer, suivre, régler, valider une idée, supprimer.
 */
class PotController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $pots = Pot::query()
            ->whereBelongsTo($request->user(), 'owner')
            ->with(['owner', 'ideas' => fn ($q) => $q->withCount('voters'), 'contributions.idea'])
            ->latest()
            ->get();

        return PotResource::collection($pots);
    }

    public function store(StorePotRequest $request): JsonResponse
    {
        $data = $request->validated();

        $pot = DB::transaction(function () use ($request, $data): Pot {
            $pot = $request->user()->pots()->create([
                'title' => trim($data['title']),
                'for_name' => trim($data['for']),
                'occasion' => $data['occasion'] ?? 'anniversaire',
                'color' => $data['color'],
                'goal' => $data['goal'] ?? null,
                'currency' => $request->currency(),
                'url' => $data['url'] ?? null,
                'pay_phone' => $data['payPhone'] ?? null,
                'pay_network' => $data['payNetwork'] ?? null,
                'deadline_on' => $data['deadlineOn'] ?? null,
                'note' => self::clean($data['note'] ?? null),
            ]);

            foreach ($data['ideas'] ?? [] as $label) {
                $pot->ideas()->create(['label' => trim($label)]);
            }

            return $pot;
        });

        return (new PotResource($pot->loadDetails()))
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    public function show(Pot $pot): PotResource
    {
        Gate::authorize('view', $pot);

        return new PotResource($pot->loadDetails());
    }

    public function update(StorePotRequest $request, Pot $pot): PotResource
    {
        Gate::authorize('update', $pot);

        $data = $request->validated();

        foreach (['title' => 'title', 'for' => 'for_name', 'occasion' => 'occasion', 'color' => 'color'] as $input => $column) {
            if (isset($data[$input])) {
                $pot->{$column} = is_string($data[$input]) ? trim($data[$input]) : $data[$input];
            }
        }
        foreach (['goal' => 'goal', 'url' => 'url', 'payPhone' => 'pay_phone', 'payNetwork' => 'pay_network', 'deadlineOn' => 'deadline_on'] as $input => $column) {
            if (array_key_exists($input, $data)) {
                $pot->{$column} = $data[$input];
            }
        }
        if (isset($data['currency'])) {
            $pot->currency = $request->currency();

            // Les montants déjà déclarés l'ont été dans l'ancienne devise.
            if ($pot->isDirty('currency') && $pot->contributions()->where('amount', '>', 0)->exists()) {
                throw ValidationException::withMessages(['currency' => 'Quelqu’un participe déjà : la devise ne peut plus changer.']);
            }
        }
        if (array_key_exists('note', $data)) {
            $pot->note = self::clean($data['note']);
        }

        DB::transaction(function () use ($pot, $data): void {
            $pot->save();

            if (array_key_exists('chosenIdeaId', $data)) {
                $pot->ideas()->update(['chosen_at' => null]);

                if ($data['chosenIdeaId'] !== null) {
                    $pot->ideas()->whereKey($data['chosenIdeaId'])->update(['chosen_at' => now()]);
                }
            }
        });

        return new PotResource($pot->loadDetails());
    }

    public function destroy(Pot $pot): Response
    {
        Gate::authorize('delete', $pot);

        $pot->delete();
        Activity::forget($pot->owner, "/cagnotte/{$pot->id}");

        return response()->noContent();
    }

    public function storeIdea(Request $request, Pot $pot): JsonResponse
    {
        Gate::authorize('update', $pot);

        $label = trim((string) $request->validate([
            'label' => ['required', 'string', new Respectful, 'max:60'],
        ], [
            'label.required' => 'Écris ton idée.',
            'label.max' => 'L’idée est trop longue (60 caractères maximum).',
        ])['label']);

        $ideas = $pot->ideas()->pluck('label');

        if ($ideas->count() >= Pot::MAX_IDEAS) {
            throw ValidationException::withMessages(['label' => 'Pas plus de '.Pot::MAX_IDEAS.' idées.']);
        }

        if ($ideas->contains(fn (string $existing): bool => mb_strtolower($existing) === mb_strtolower($label))) {
            throw ValidationException::withMessages(['label' => 'Cette idée est déjà dans la liste.']);
        }

        $pot->ideas()->create(['label' => $label]);

        return (new PotResource($pot->loadDetails()))
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    public function destroyIdea(Pot $pot, int $idea): PotResource
    {
        Gate::authorize('update', $pot);

        $pot->ideas()->findOrFail($idea)->delete();

        return new PotResource($pot->loadDetails());
    }

    private static function clean(?string $text): ?string
    {
        $text = trim((string) $text);

        return $text === '' ? null : $text;
    }
}
