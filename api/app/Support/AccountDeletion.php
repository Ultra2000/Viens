<?php

namespace App\Support;

use App\Models\Party;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * Supprimer un compte, pour de bon : ses soirées (avec leurs photos), tirages, listes
 * d'envies et cadeaux communs, ses notifications, appareils et connexions.
 * Ses réponses aux soirées des autres restent dans leur liste d'invités, mais
 * détachées du compte et sans e-mail : on ne lui écrit plus.
 */
class AccountDeletion
{
    public static function run(User $user): void
    {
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
    }
}
