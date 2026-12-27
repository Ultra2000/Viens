<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\PartyResource;
use App\Models\Guest;
use App\Models\Party;
use App\Models\PartyBlock;
use App\Support\GuestMail;
use App\Support\Moderation;
use App\Support\Push;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/**
 * L'organisateur valide une réponse (l'invité voit alors l'adresse exacte), retire un invité ou le bloque.
 */
class PartyGuestController extends Controller
{
    public function approve(Party $party, Guest $guest): PartyResource
    {
        Gate::authorize('update', $party);

        if ($guest->approved_at === null) {
            $guest->forceFill(['approved_at' => now()])->save();

            if ($party->address && $party->addressVisibleTo($guest)) {
                GuestMail::sendTo($party, $guest, 'Ta réponse est validée', ['Adresse : '.$party->address.'.']);
                Push::send([$guest->user_id], $party->title, 'Ta réponse est validée : l’adresse t’attend dans l’invitation.', ['href' => "/c/{$party->link}"]);
            }
        }

        return new PartyResource($party->loadDetails());
    }

    /**
     * Retirer un invité de la liste (réponse en double, erreur…). Avec block : il n'ouvre plus la soirée,
     * et ses messages et photos partent avec lui. Il n'est pas prévenu.
     */
    public function destroy(Request $request, Party $party, Guest $guest): PartyResource
    {
        Gate::authorize('update', $party);

        // L'organisateur peut retirer sa propre réponse, pas se bloquer.
        Moderation::removeGuest($party, $guest, $request->boolean('block') && $guest->user_id !== $party->user_id);

        return new PartyResource($party->loadDetails()->loadCount(Party::photoCounts()));
    }

    public function unblock(Party $party, PartyBlock $block): PartyResource
    {
        Gate::authorize('update', $party);

        $block->delete();

        return new PartyResource($party->loadDetails());
    }

    public function revoke(Party $party, Guest $guest): PartyResource
    {
        Gate::authorize('update', $party);

        $guest->forceFill(['approved_at' => null])->save();

        return new PartyResource($party->loadDetails());
    }
}
