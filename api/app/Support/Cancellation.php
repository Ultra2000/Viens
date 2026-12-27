<?php

namespace App\Support;

use App\Enums\Rsvp;
use App\Mail\PartyCancelledMail;
use App\Models\Guest;
use App\Models\Party;
use App\Models\User;
use Illuminate\Support\Collection;

/**
 * Une soirée à venir va être supprimée : ceux qui comptaient venir doivent le savoir.
 * À préparer avant la suppression (of), à envoyer après (announce).
 */
final readonly class Cancellation
{
    /**
     * @param  Collection<int, Guest>  $guests
     */
    private function __construct(private Party $party, private User $host, private Collection $guests) {}

    public static function of(Party $party): self
    {
        $guests = $party->isOver() ? collect() : $party->guests()
            ->where(fn ($query) => $query->whereNull('rsvp')->orWhere('rsvp', '!=', Rsvp::No->value))
            ->where(fn ($query) => $query->whereNull('user_id')->orWhere('user_id', '!=', $party->user_id))
            ->get();

        return new self($party, $party->host, $guests);
    }

    /**
     * Ceux qui ont un compte reçoivent une notification, ceux qui ont laissé leur adresse un e-mail.
     * Les autres sont à prévenir par l'organisateur : toTell donne leurs prénoms.
     *
     * @param  string|null  $by  qui annule, si ce n'est pas l'organisateur
     * @return array{told: int, toTell: list<string>}
     */
    public function announce(?string $by = null): array
    {
        $by ??= $this->host->name;
        $when = $this->party->starts_at ? GuestMail::formatDate($this->party->starts_at) : null;
        $userIds = $this->guests->pluck('user_id')->filter()->unique();

        if ($userIds->isNotEmpty()) {
            Activity::partyCancelled($this->party, $by, $userIds, $when);
        }

        GuestMail::deliverAll(
            $this->guests->pluck('email')->filter()->unique(),
            new PartyCancelledMail($this->party->title, $by, $when),
        );

        [$told, $toTell] = $this->guests->partition(fn (Guest $guest): bool => $guest->user_id !== null || $guest->email !== null);

        return ['told' => $told->count(), 'toTell' => $toTell->pluck('name')->values()->all()];
    }
}
