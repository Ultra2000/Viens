<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\PushToken;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * Le téléphone de l'utilisateur connecté s'inscrit (ou se désinscrit) aux notifications push.
 */
class PushTokenController extends Controller
{
    /**
     * Enregistre le jeton Expo du téléphone. S'il servait à un autre compte, il change de propriétaire.
     */
    public function store(Request $request): Response
    {
        $data = $request->validate([
            'token' => ['required', 'string', 'max:255', 'regex:/^Expo(nent)?PushToken\[[^\]]+\]$/'],
            'platform' => ['nullable', 'string', 'in:ios,android'],
        ], [
            'token.regex' => 'Ce jeton de notification n’est pas reconnu.',
        ]);

        $token = PushToken::query()->firstOrNew(['token' => $data['token']]);
        $token->platform = $data['platform'] ?? null;
        $token->user()->associate($request->user());
        $token->save();

        return response()->noContent();
    }

    /**
     * À la déconnexion, ou quand l'utilisateur ne veut plus de notifications sur ce téléphone.
     */
    public function destroy(Request $request): Response
    {
        $data = $request->validate([
            'token' => ['required', 'string', 'max:255'],
        ]);

        $request->user()->pushTokens()->where('token', $data['token'])->delete();

        return response()->noContent();
    }
}
