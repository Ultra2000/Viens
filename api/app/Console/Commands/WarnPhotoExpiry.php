<?php

namespace App\Console\Commands;

use App\Models\Party;
use App\Support\Activity;
use App\Support\GuestMail;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

/**
 * Un mois avant l'effacement des photos hors album (un an après la soirée), on prévient
 * l'organisateur (fil d'activité et notification) et les invités qui ont laissé leur e-mail.
 * Une seule fois par soirée.
 */
#[Signature('photos:warn-expiry')]
#[Description('Prévient hôtes et invités un mois avant l’effacement des photos hors album')]
class WarnPhotoExpiry extends Command
{
    public function handle(): int
    {
        $count = 0;

        Party::query()
            ->whereNull('photos_warned_at')
            ->where('starts_at', '<=', now()->subMonthsNoOverflow(Party::PHOTO_WARN_MONTHS))
            ->where('starts_at', '>', now()->subMonthsNoOverflow(Party::PHOTO_KEEP_MONTHS))
            ->whereHas('photos', fn ($query) => $query->where('in_album', false))
            ->with('host')
            ->lazyById()
            ->each(function (Party $party) use (&$count): void {
                $day = GuestMail::formatDay($party->photosExpireAt());

                Activity::photosExpiring($party);
                GuestMail::send($party, 'all', "Les photos de « {$party->title} » seront effacées le {$day}", [
                    'Pense à enregistrer celles que tu veux garder.',
                    "Les photos que {$party->host->name} a mises dans l’album souvenir, elles, restent.",
                ]);

                $party->forceFill(['photos_warned_at' => now()])->save();
                $count++;
            });

        $this->info("{$count} soirée(s) prévenue(s).");

        return self::SUCCESS;
    }
}
