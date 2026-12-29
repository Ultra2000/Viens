<?php

namespace App\Console\Commands;

use App\Enums\Rsvp;
use App\Models\Guest;
use App\Models\Party;
use App\Support\Activity;
use App\Support\GuestMail;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

/**
 * La veille d'une soirée, on la rappelle aux invités qui ne disent pas « non » :
 * sur leur compte (activité et notification), et par e-mail s'ils l'ont laissé.
 * Une seule fois par soirée, sauf si elle change de jour.
 */
#[Signature('parties:remind')]
#[Description('Rappelle aux invités les soirées du lendemain')]
class RemindParties extends Command
{
    public function handle(): int
    {
        $count = 0;
        $tomorrow = now('Europe/Paris')->addDay()->startOfDay();

        Party::query()
            ->whereNull('reminded_at')
            ->where('starts_at', '>=', $tomorrow->copy()->utc())
            ->where('starts_at', '<', $tomorrow->copy()->addDay()->utc())
            ->with('host')
            ->lazyById()
            ->each(function (Party $party) use (&$count): void {
                // Noté avant l'envoi : mieux vaut un rappel perdu qu'un rappel en double.
                $party->forceFill(['reminded_at' => now()])->save();

                $guests = $party->guests()
                    ->where(fn ($query) => $query->whereNull('user_id')->orWhere('user_id', '!=', $party->user_id))
                    ->where(fn ($query) => $query->whereNull('rsvp')->orWhere('rsvp', '!=', Rsvp::No->value))
                    ->with('claims.item')
                    ->get();

                Activity::partyTomorrow($party, $guests);
                $guests->each(fn (Guest $guest) => GuestMail::sendTo($party, $guest, 'C’est demain !', $this->lines($party, $guest)));
                $count++;
            });

        $this->info("{$count} soirée(s) rappelée(s).");

        return self::SUCCESS;
    }

    /**
     * L'adresse ne part qu'à ceux qui ont le droit de la voir.
     *
     * @return list<string>
     */
    private function lines(Party $party, Guest $guest): array
    {
        $place = collect([$party->place, $party->city])->filter()->unique()->join(', ');
        $bring = $guest->rsvp === Rsvp::Yes ? $guest->bringSummary() : null;

        return array_values(array_filter([
            'Rendez-vous '.GuestMail::formatDate($party->starts_at).($place ? " · {$place}." : '.'),
            $party->address && $party->addressVisibleTo($guest) ? "Adresse : {$party->address}." : null,
            $bring ? "Tu ramènes : {$bring}." : null,
            $guest->rsvp === Rsvp::Yes ? null : "{$party->host->name} attend encore ta réponse : dis-lui si tu viens.",
        ]));
    }
}
