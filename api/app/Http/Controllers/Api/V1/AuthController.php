<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Mail\MagicLinkMail;
use App\Models\GiftParticipant;
use App\Models\MagicLink;
use App\Models\PotContribution;
use App\Models\User;
use App\Models\WishItem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Connexion de l'organisateur.
 *
 * 1. Au premier lancement, l'app crée un compte « appareil » (prénom seul) et garde le jeton.
 * 2. Plus tard, il peut ajouter son e-mail par lien magique pour retrouver ses soirées ailleurs.
 */
class AuthController extends Controller
{
    /**
     * Crée un compte « appareil » et renvoie son jeton d'accès.
     */
    public function device(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:40'],
        ]);

        $user = User::create(['name' => trim($validated['name'])]);

        return $this->tokenResponse($user, Response::HTTP_CREATED);
    }

    /**
     * Envoie un lien de connexion par e-mail.
     * Répond toujours 202 pour ne pas révéler quels e-mails ont un compte.
     */
    public function sendMagicLink(Request $request): Response
    {
        $validated = $request->validate([
            'email' => ['required', 'email:rfc', 'max:255'],
        ]);

        $email = Str::lower($validated['email']);
        $token = MagicLink::issue($email, $request->user('sanctum'));
        $url = rtrim(config('app.frontend_url'), '/').'/connexion?token='.$token;

        Mail::to($email)->send(new MagicLinkMail($url));

        return response()->noContent(Response::HTTP_ACCEPTED);
    }

    /**
     * Échange un lien magique contre un jeton d'accès.
     * Si un compte existe déjà pour cet e-mail, les soirées du compte « appareil » y sont rattachées.
     */
    public function verifyMagicLink(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'token' => ['required', 'string', 'size:64'],
        ]);

        $link = MagicLink::findValid($validated['token']);

        if (! $link) {
            throw ValidationException::withMessages([
                'token' => 'Ce lien a expiré ou a déjà servi. Demande-en un nouveau.',
            ]);
        }

        $user = DB::transaction(function () use ($link): User {
            $link->forceFill(['used_at' => now()])->save();

            $existing = User::where('email', $link->email)->first();
            $device = $link->user;

            if ($existing) {
                if ($device && $device->isNot($existing)) {
                    $this->mergeInto($device, $existing);
                }
                $user = $existing;
            } elseif ($device) {
                $device->email = $link->email;
                $user = $device;
            } else {
                $user = new User(['name' => Str::of($link->email)->before('@')->ucfirst()->limit(40, '')->toString()]);
                $user->email = $link->email;
            }

            $user->email_verified_at ??= now();
            $user->save();

            return $user;
        });

        return $this->tokenResponse($user);
    }

    /**
     * Révoque le jeton utilisé pour cette requête.
     */
    public function logout(Request $request): Response
    {
        $request->user()->currentAccessToken()->delete();

        return response()->noContent();
    }

    /**
     * Rattache tout ce qu'a fait un compte « appareil » au compte e-mail, puis le supprime.
     * Ce qui n'est pas déplacé ici serait effacé avec lui (clés étrangères en cascade).
     */
    private function mergeInto(User $from, User $to): void
    {
        $from->parties()->update(['user_id' => $to->id]);
        $from->giftExchanges()->update(['user_id' => $to->id]);
        $from->wishlists()->update(['user_id' => $to->id]);
        $from->pots()->update(['user_id' => $to->id]);
        $from->notifications()->update(['notifiable_id' => $to->id]);
        GiftParticipant::query()->whereBelongsTo($from)->update(['user_id' => $to->id]);
        PotContribution::query()->where('user_id', $from->id)->update(['user_id' => $to->id]);
        WishItem::query()->where('reserver_user_id', $from->id)->update(['reserver_user_id' => $to->id]);

        $alreadyAnswered = $to->guestEntries()->pluck('party_id');
        $from->guestEntries()->whereIn('party_id', $alreadyAnswered)->update(['user_id' => null]);
        $from->guestEntries()->update(['user_id' => $to->id]);

        $from->tokens()->delete();
        $from->delete();
    }

    private function tokenResponse(User $user, int $status = Response::HTTP_OK): JsonResponse
    {
        return response()->json([
            'token' => $user->createToken('app')->plainTextToken,
            'user' => new UserResource($user),
        ], $status);
    }
}
