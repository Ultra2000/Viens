<?php

namespace App\Support;

use App\Enums\Rsvp;
use App\Mail\PartyNewsMail;
use App\Models\Guest;
use App\Models\Party;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Mail;

/**
 * Les infos d'une soirée par e-mail, pour les invités qui ont laissé leur adresse (facultatif, sans compte).
 * L'envoi part après la réponse HTTP : l'organisateur n'attend pas le serveur d'e-mails.
 */
class GuestMail
{
    /** « samedi 13 décembre à 20h », à l'heure de Paris. */
    public static function formatDate(CarbonInterface $date): string
    {
        $local = $date->copy()->setTimezone('Europe/Paris')->locale('fr');

        return $local->isoFormat('dddd D MMMM [à] H[h]').($local->minute ? $local->format('i') : '');
    }

    /**
     * @param  'came'|'all'  $audience  ceux qui viennent, ou tous ceux qui ne disent pas « non »
     * @param  list<string>  $lines
     */
    public static function send(Party $party, string $audience, string $headline, array $lines): void
    {
        $guests = $party->guests()
            ->whereNotNull('email')
            ->when(
                $audience === 'came',
                fn (Builder $query) => $query->where('rsvp', Rsvp::Yes->value),
                fn (Builder $query) => $query->where(fn (Builder $query) => $query->whereNull('rsvp')->orWhere('rsvp', '!=', Rsvp::No->value)),
            )
            ->get();

        if ($guests->isEmpty()) {
            return;
        }

        dispatch(function () use ($party, $guests, $headline, $lines): void {
            $guests->each(fn (Guest $guest) => Mail::to($guest->email)->send(new PartyNewsMail($party, $guest, $headline, $lines)));
        })->afterResponse();
    }
}
