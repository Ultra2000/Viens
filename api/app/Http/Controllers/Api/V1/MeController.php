<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\Currency;
use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\Party;
use App\Support\Activity;
use App\Support\Cancellation;
use App\Support\PhotoStorage;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * Le profil de l'organisateur connecté.
 */
class MeController extends Controller
{
    public function show(Request $request): UserResource
    {
        return new UserResource($request->user());
    }

    public function update(Request $request): UserResource
    {
        $validated = $request->validate([
            'name' => ['required_without:currency', 'string', 'max:40'],
            'currency' => ['sometimes', Rule::enum(Currency::class)],
        ]);

        if (isset($validated['name'])) {
            $validated['name'] = trim($validated['name']);
        }
        $request->user()->update($validated);

        return new UserResource($request->user());
    }

    /**
     * Supprimer son compte, pour de bon : ses soirées (avec leurs photos), tirages, listes
     * d'envies et cadeaux communs, ses notifications, appareils et connexions.
     * Ses réponses aux soirées des autres restent dans leur liste d'invités, mais
     * détachées du compte et sans e-mail : on ne lui écrit plus.
     */
    public function destroy(Request $request): Response
    {
        $user = $request->user();
        $parties = $user->parties()->get();
        $cancellations = $parties->map(fn (Party $party): Cancellation => Cancellation::of($party));
        $draws = $user->giftExchanges()->pluck('code');

        DB::transaction(function () use ($user): void {
            $user->guestEntries()->update(['email' => null]);
            $user->notifications()->delete();
            $user->tokens()->delete();
            DB::table('sessions')->where('user_id', $user->id)->delete();
            // Le reste suit par les clés étrangères (soirées, tirages, listes, cagnottes, appareils).
            $user->delete();
        });

        $parties->each(function (Party $party): void {
            PhotoStorage::forget($party);
            Activity::forgetLink("/c/{$party->link}");
        });
        // Ses soirées à venir n'auront pas lieu : les invités l'apprennent.
        $cancellations->each(fn (Cancellation $cancellation) => $cancellation->announce());
        $draws->each(fn (string $code) => Activity::forgetLink("/t/{$code}"));

        return response()->noContent();
    }
}
