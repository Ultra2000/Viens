<?php

namespace App\Http\Controllers;

use App\Mail\AccountDeletionMail;
use App\Models\User;
use App\Support\AccountDeletion;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Illuminate\View\View;

/**
 * Supprimer son compte sans l'app (demandé par Google Play) : un lien par e-mail, puis une confirmation.
 */
class AccountDeletionController extends Controller
{
    /** Durée de validité du lien. */
    public const LINK_MINUTES = 30;

    /** E-mails par heure pour une même adresse. */
    private const MAILS_PER_HOUR = 3;

    public function form(): View
    {
        return view('compte.suppression');
    }

    /**
     * Même réponse que l'adresse ait un compte ou non.
     */
    public function send(Request $request): RedirectResponse
    {
        $email = Str::lower($request->validate(
            ['email' => ['required', 'email:rfc', 'max:255']],
            ['email.*' => 'Cette adresse e-mail n’a pas l’air valide.'],
        )['email']);
        $key = "account-deletion:{$email}";

        if (RateLimiter::tooManyAttempts($key, self::MAILS_PER_HOUR)) {
            throw ValidationException::withMessages(['email' => 'On a déjà envoyé plusieurs e-mails à cette adresse. Regarde tes messages, ou réessaie dans une heure.']);
        }
        RateLimiter::hit($key, 3600);

        $user = User::firstWhere('email', $email);

        if ($user) {
            $url = URL::temporarySignedRoute('account.deletion.confirm', now()->addMinutes(self::LINK_MINUTES), $user);
            // Après la réponse : sa durée ne dit pas si le compte existe.
            dispatch(fn () => rescue(fn () => Mail::to($email)->send(new AccountDeletionMail($url))))->afterResponse();
        }

        return redirect()->route('account.deletion')->with('sent', $email);
    }

    public function confirm(User $user): Response
    {
        return response()->view('compte.confirmation', [
            'user' => $user,
            'action' => URL::temporarySignedRoute('account.deletion.destroy', now()->addMinutes(self::LINK_MINUTES), $user),
        ])->header('Cache-Control', 'no-store, private')->header('Referrer-Policy', 'no-referrer');
    }

    public function destroy(User $user): RedirectResponse
    {
        AccountDeletion::run($user);

        return redirect()->route('account.deletion')->with('deleted', true);
    }
}
