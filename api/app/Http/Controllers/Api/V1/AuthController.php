<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Mail\MagicLinkMail;
use App\Models\GiftParticipant;
use App\Models\MagicLink;
use App\Models\PartyBlock;
use App\Models\PotContribution;
use App\Models\Report;
use App\Models\User;
use App\Models\WishItem;
use App\Rules\Respectful;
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
 * 2. Plus tard, il peut ajouter son e-mail, confirmé par un code, pour retrouver ses soirées ailleurs.
 */
class AuthController extends Controller
{
    /**
     * Crée un compte « appareil » et renvoie son jeton d'accès.
     */
    public function device(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', new Respectful, 'max:40'],
        ]);

        $user = User::create(['name' => trim($validated['name'])]);

        return $this->tokenResponse($user, Response::HTTP_CREATED);
    }

    /**
     * Envoie par e-mail un code à taper sur cet appareil et, si on n'est pas déjà connecté, un lien de connexion.
     * Répond toujours 202 pour ne pas révéler quels e-mails ont un compte.
     */
    public function sendMagicLink(Request $request): Response
    {
        $validated = $request->validate([
            'email' => ['required', 'email:rfc', 'max:255'],
        ]);

        $email = Str::lower($validated['email']);
        $device = $request->user('sanctum');
        ['token' => $token, 'code' => $code] = MagicLink::issue($email, $device);

        // Depuis un compte « appareil », seul le code rattache ses soirées à l'e-mail : le lien ouvrirait un compte à part.
        $url = $device ? null : rtrim(config('app.frontend_url'), '/').'/connexion?token='.$token;

        Mail::to($email)->send(new MagicLinkMail($code, $url));

        return response()->noContent(Response::HTTP_ACCEPTED);
    }

    /**
     * Échange un lien magique contre un jeton d'accès au compte de cet e-mail.
     * Le lien peut être ouvert n'importe où : il ne rattache jamais le compte « appareil » qui l'a demandé.
     */
    public function verifyMagicLink(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'token' => ['required', 'string', 'size:64'],
        ], ['token.*' => 'Ce lien de connexion est incomplet.']);

        $user = DB::transaction(function () use ($validated): ?User {
            $link = MagicLink::findValid($validated['token']);

            if (! $link) {
                return null;
            }

            $link->forceFill(['used_at' => now()])->save();

            return $this->signIn($link, null);
        });

        return $user ? $this->tokenResponse($user) : throw ValidationException::withMessages([
            'token' => 'Ce lien a expiré ou a déjà servi. Demande-en un nouveau.',
        ]);
    }

    /**
     * Échange le code reçu par e-mail contre un jeton d'accès, sur l'appareil qui l'a demandé.
     * Les soirées de son compte « appareil » suivent.
     */
    public function verifyCode(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'string', 'max:255'],
            'code' => ['required', 'string', 'digits:'.MagicLink::CODE_LENGTH],
        ], [
            'code.*' => 'Le code fait '.MagicLink::CODE_LENGTH.' chiffres.',
        ]);
        $viewer = $request->user('sanctum');

        $user = DB::transaction(function () use ($validated, $viewer): ?User {
            $link = MagicLink::findByCode(Str::lower(trim($validated['email'])), $validated['code'], $viewer);

            if (! $link) {
                return null;
            }

            $link->forceFill(['used_at' => now(), 'code_hash' => null])->save();

            return $this->signIn($link, $viewer);
        });

        return $user ? $this->tokenResponse($user) : throw ValidationException::withMessages([
            'code' => 'Ce code n’est pas le bon, ou il a expiré. Vérifie-le, ou demandes-en un nouveau.',
        ]);
    }

    /**
     * Le compte de cet e-mail, créé au besoin. Celui de l'appareil le devient, ou le rejoint s'il existe déjà.
     */
    private function signIn(MagicLink $link, ?User $device): User
    {
        $existing = User::where('email', $link->email)->first();

        if ($existing?->isSuspended()) {
            throw ValidationException::withMessages(['code' => 'Ce compte est fermé : il n’a pas respecté les conditions d’utilisation.']);
        }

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
        PartyBlock::query()->where('user_id', $from->id)->update(['user_id' => $to->id]);
        Report::query()->where('author_user_id', $from->id)->update(['author_user_id' => $to->id]);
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
