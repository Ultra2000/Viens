<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\Currency;
use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Rules\Respectful;
use App\Support\AccountDeletion;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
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
            'name' => ['required_without:currency', 'string', new Respectful, 'max:40'],
            'currency' => ['sometimes', Rule::enum(Currency::class)],
        ]);

        if (isset($validated['name'])) {
            $validated['name'] = trim($validated['name']);
        }
        $request->user()->update($validated);

        return new UserResource($request->user());
    }

    public function destroy(Request $request): Response
    {
        AccountDeletion::run($request->user());

        return response()->noContent();
    }
}
