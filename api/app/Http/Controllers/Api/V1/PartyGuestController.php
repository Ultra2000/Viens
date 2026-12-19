<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\PartyResource;
use App\Models\Guest;
use App\Models\Party;
use App\Support\GuestMail;
use App\Support\Push;
use Illuminate\Support\Facades\Gate;

/**
 * L'organisateur valide (ou retire) une réponse : l'invité voit alors l'adresse exacte.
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

    public function revoke(Party $party, Guest $guest): PartyResource
    {
        Gate::authorize('update', $party);

        $guest->forceFill(['approved_at' => null])->save();

        return new PartyResource($party->loadDetails());
    }
}
