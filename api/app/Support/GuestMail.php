<?php

namespace App\Support;

use App\Enums\Rsvp;
use App\Mail\PartyNewsMail;
use App\Models\Guest;
use App\Models\Party;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Mail\Mailable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;

/**
 * Les infos d'une soirée par e-mail, pour les invités qui ont laissé leur adresse (facultatif, sans compte).
 * L'envoi part après la réponse HTTP : l'organisateur n'attend pas le serveur d'e-mails.
 */
class GuestMail
{
    /** E-mails par jour et par adresse, au plus. L'adresse n'est pas vérifiée : elle peut être celle de quelqu'un d'autre. */
    public const MAX_PER_DAY = 10;

    /** « samedi 13 décembre à 20h », à l'heure de Paris. */
    public static function formatDate(CarbonInterface $date): string
    {
        $local = $date->copy()->setTimezone('Europe/Paris')->locale('fr');

        return $local->isoFormat('dddd D MMMM [à] H[h]').($local->minute ? $local->format('i') : '');
    }

    /** « 13 décembre 2026 », à l'heure de Paris. */
    public static function formatDay(CarbonInterface $date): string
    {
        return $date->copy()->setTimezone('Europe/Paris')->locale('fr')->isoFormat('D MMMM YYYY');
    }

    /**
     * Un e-mail pour un seul invité, s'il a laissé son adresse.
     *
     * @param  list<string>  $lines
     */
    public static function sendTo(Party $party, Guest $guest, string $headline, array $lines): void
    {
        if (! $guest->email) {
            return;
        }

        dispatch(fn () => self::deliver($guest->email, new PartyNewsMail($party, $guest, $headline, $lines)))->afterResponse();
    }

    /**
     * @param  'came'|'all'  $audience  ceux qui viennent, ou tous ceux qui ne disent pas « non »
     * @param  list<string>  $lines
     * @param  list<string>  $addressLines  seulement pour ceux qui ont le droit de voir l'adresse
     */
    public static function send(Party $party, string $audience, string $headline, array $lines, array $addressLines = []): void
    {
        $guests = $party->guests()
            ->whereNotNull('email')
            ->when(
                $audience === 'came',
                fn (Builder $query) => $query->where('rsvp', Rsvp::Yes->value),
                fn (Builder $query) => $query->where(fn (Builder $query) => $query->whereNull('rsvp')->orWhere('rsvp', '!=', Rsvp::No->value)),
            )
            ->get()
            ->map(fn (Guest $guest): array => [
                $guest,
                $party->addressVisibleTo($guest) ? [...$lines, ...$addressLines] : $lines,
            ])
            ->filter(fn (array $entry): bool => $entry[1] !== []);

        if ($guests->isEmpty()) {
            return;
        }

        dispatch(function () use ($party, $guests, $headline): void {
            $guests->each(fn (array $entry) => self::deliver($entry[0]->email, new PartyNewsMail($party, $entry[0], $headline, $entry[1])));
        })->afterResponse();
    }

    /**
     * Le même e-mail à plusieurs adresses, chacune à part.
     *
     * @param  Collection<int, string>  $emails
     */
    public static function deliverAll(Collection $emails, Mailable $mail): void
    {
        if ($emails->isNotEmpty()) {
            dispatch(fn () => $emails->each(fn (string $email) => self::deliver($email, clone $mail)))->afterResponse();
        }
    }

    /**
     * Un envoi raté ne prive pas les autres invités du leur.
     */
    private static function deliver(string $email, Mailable $mail): void
    {
        rescue(fn () => RateLimiter::attempt(
            'guest-mail:'.hash('sha256', $email),
            self::MAX_PER_DAY,
            fn () => Mail::to($email)->send($mail),
            86400,
        ));
    }
}
