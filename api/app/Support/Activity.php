<?php

namespace App\Support;

use App\Enums\Rsvp;
use App\Models\GiftExchange;
use App\Models\GiftIdea;
use App\Models\GiftParticipant;
use App\Models\Guest;
use App\Models\Party;
use App\Models\PartyMessage;
use App\Models\PartyPhoto;
use App\Models\Pot;
use App\Models\PotContribution;
use App\Models\PotIdea;
use App\Models\Report;
use App\Models\User;
use App\Models\WishItem;
use App\Models\Wishlist;
use App\Notifications\ActivityNotification;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;

/**
 * Prévient l'organisateur de ce qui se passe sur ses soirées, ses tirages et ses listes d'envies,
 * et les invités qui ont un compte quand l'organisateur les relance ou leur écrit, ou la veille de la soirée.
 *
 * Règles : on ne prévient jamais quelqu'un de ses propres actions, et quand la même personne
 * refait la même chose peu après (elle change d'avis), la ligne non lue est remplacée
 * au lieu d'en empiler une nouvelle.
 */
class Activity
{
    /** Fenêtre pendant laquelle une ligne non lue est remplacée plutôt que doublée. */
    private const MERGE_MINUTES = 30;

    /** Une même relance n'arrive pas deux fois à la même personne dans ce délai. */
    private const REMIND_MINUTES = 60;

    public static function responded(Party $party, Guest $guest, ?string $bringSummary): void
    {
        $title = match ($guest->rsvp) {
            Rsvp::Yes => $guest->plus_ones > 0
                ? "{$guest->name} vient avec {$guest->plus_ones} personne".($guest->plus_ones > 1 ? 's' : '')
                : "{$guest->name} vient",
            Rsvp::Maybe => "{$guest->name} viendra peut-être",
            default => "{$guest->name} ne vient pas",
        };

        self::record($party->host, $guest->user_id, [
            'key' => "rsvp:{$guest->id}",
            'kind' => 'rsvp',
            'title' => $title,
            'detail' => $bringSummary ? "{$party->title} · ramène : {$bringSummary}" : $party->title,
            'actor' => self::actor($guest->name, $guest->color),
            'href' => "/soiree/{$party->id}",
        ]);
    }

    public static function votedDates(Party $party, Guest $guest, int $count): void
    {
        self::record($party->host, $guest->user_id, [
            'key' => "poll:{$guest->id}",
            'kind' => 'poll',
            'title' => $count ? "{$guest->name} a donné ses dispos" : "Aucune date ne va à {$guest->name}",
            'detail' => $count ? "{$party->title} · {$count} date".($count > 1 ? 's' : '') : $party->title,
            'actor' => self::actor($guest->name, $guest->color),
            'href' => "/soiree/{$party->id}",
        ]);
    }

    public static function giftVote(Party $party, Guest $guest, ?GiftIdea $idea): void
    {
        if (! $idea) {
            return;
        }

        self::record($party->host, $guest->user_id, [
            'key' => "gift-vote:{$guest->id}",
            'kind' => 'gift',
            'title' => "{$guest->name} a voté pour « {$idea->label} »",
            'detail' => self::giftDetail($party),
            'actor' => self::actor($guest->name, $guest->color),
            'href' => "/soiree/{$party->id}/cadeau",
        ]);
    }

    public static function giftAmount(Party $party, Guest $guest): void
    {
        self::record($party->host, $guest->user_id, [
            'key' => "gift-amount:{$guest->id}",
            'kind' => 'gift',
            'title' => $guest->gift_amount
                ? "{$guest->name} participe {$party->gift_currency->format($guest->gift_amount)}"
                : "{$guest->name} ne participe plus",
            'detail' => self::giftDetail($party),
            'actor' => self::actor($guest->name, $guest->color),
            'href' => "/soiree/{$party->id}/cadeau",
        ]);
    }

    public static function potVote(Pot $pot, PotContribution $contribution, ?PotIdea $idea): void
    {
        if (! $idea) {
            return;
        }

        self::record($pot->owner, $contribution->user_id, [
            'key' => "pot-vote:{$contribution->id}",
            'kind' => 'gift',
            'title' => "{$contribution->name} a voté pour « {$idea->label} »",
            'detail' => $pot->title,
            'actor' => self::actor($contribution->name, $contribution->color),
            'href' => "/cagnotte/{$pot->id}",
        ]);
    }

    public static function potAmount(Pot $pot, PotContribution $contribution): void
    {
        self::record($pot->owner, $contribution->user_id, [
            'key' => "pot-amount:{$contribution->id}",
            'kind' => 'gift',
            'title' => $contribution->amount
                ? "{$contribution->name} participe {$pot->currency->format($contribution->amount)}"
                : "{$contribution->name} ne participe plus",
            'detail' => $pot->title,
            'actor' => self::actor($contribution->name, $contribution->color),
            'href' => "/cagnotte/{$pot->id}",
        ]);
    }

    public static function drawRevealed(GiftExchange $exchange, GiftParticipant $participant): void
    {
        self::record($exchange->host, $participant->user_id, [
            'key' => "draw-reveal:{$participant->id}",
            'kind' => 'draw',
            'title' => "{$participant->name} a découvert son tirage",
            'detail' => $exchange->title,
            'actor' => self::actor($participant->name, $participant->color),
            'href' => "/tirage/{$exchange->id}",
        ]);
    }

    public static function drawWishes(GiftExchange $exchange, GiftParticipant $participant): void
    {
        self::record($exchange->host, $participant->user_id, [
            'key' => "draw-wishes:{$participant->id}",
            'kind' => 'draw',
            'title' => "{$participant->name} a écrit sa liste d’envies",
            'detail' => $exchange->title,
            'actor' => self::actor($participant->name, $participant->color),
            'href' => "/tirage/{$exchange->id}",
        ]);
    }

    /**
     * Des photos arrivent : une seule ligne par personne tant qu'elle n'est pas lue (envoi en rafale).
     */
    public static function photosAdded(Party $party, PartyPhoto $photo, ?Guest $guest): void
    {
        $count = $party->photos()->where('author_name', $photo->author_name)->count();

        self::record($party->host, $guest?->user_id, [
            'key' => "photos:{$party->id}:".mb_strtolower($photo->author_name),
            'kind' => 'photo',
            'title' => "{$photo->author_name} a ajouté ".($count > 1 ? "{$count} photos" : 'une photo'),
            'detail' => $party->title,
            'actor' => self::actor($photo->author_name, $photo->author_color),
            'href' => "/soiree/{$party->id}/photos",
        ]);
    }

    /**
     * Dans un mois, les photos hors album de la soirée seront effacées : l'organisateur peut encore en ajouter à l'album.
     */
    public static function photosExpiring(Party $party): void
    {
        self::record($party->host, null, [
            'key' => "photos-expiring:{$party->id}",
            'kind' => 'photo',
            'title' => 'Les photos hors album seront effacées le '.GuestMail::formatDay($party->photosExpireAt()),
            'detail' => "{$party->title} · mets dans l’album celles à garder",
            'actor' => null,
            'href' => "/soiree/{$party->id}/photos",
        ]);
    }

    /**
     * Un ami réserve un cadeau de la liste d'envies : la personne fêtée sait quoi, jamais qui.
     */
    public static function wishTaken(Wishlist $wishlist, WishItem $item): void
    {
        self::record($wishlist->owner, $item->reserver_user_id, [
            'key' => "wish:{$item->id}",
            'kind' => 'wish',
            'title' => "« {$item->label} » est pris",
            'detail' => $wishlist->title,
            'actor' => null,
            'href' => "/liste/{$wishlist->id}",
        ]);
    }

    /**
     * L'ami annule sa réservation : la ligne disparaît si elle n'a pas encore été lue.
     */
    public static function wishReleased(Wishlist $wishlist, WishItem $item): void
    {
        $wishlist->owner->unreadNotifications()
            ->where('type', ActivityNotification::class)
            ->where('data->key', "wish:{$item->id}")
            ->delete();
    }

    /**
     * L'organisateur relance des personnes qui ont un compte.
     *
     * @param  list<int>  $userIds
     * @param  array{key: string, title: string, detail: string, href: string}  $reminder
     * @return list<int> ceux qui viennent d'être prévenus (les autres l'ont été il y a peu)
     */
    public static function remind(User $from, array $userIds, array $reminder): array
    {
        $recent = DatabaseNotification::query()
            ->where('type', ActivityNotification::class)
            ->where('notifiable_type', $from->getMorphClass())
            ->whereIn('notifiable_id', $userIds)
            ->where('data->key', $reminder['key'])
            ->where('created_at', '>=', now()->subMinutes(self::REMIND_MINUTES))
            ->pluck('notifiable_id')
            ->map(fn ($id): int => (int) $id);

        $users = User::whereIn('id', $userIds)->whereNotIn('id', $recent)->whereKeyNot($from->id)->get();

        self::deliver($users, [...$reminder, 'kind' => 'message', 'actor' => self::actor($from->name, 'lime')]);

        return $users->pluck('id')->all();
    }

    /**
     * Le rappel de la veille, aux invités qui ont un compte. Pas d'heure : l'app la montre dans le fuseau du téléphone.
     *
     * @param  Collection<int, Guest>  $guests
     */
    public static function partyTomorrow(Party $party, Collection $guests): void
    {
        $place = collect([$party->place, $party->city])->filter()->unique()->join(', ');

        $guests->whereNotNull('user_id')
            ->groupBy(function (Guest $guest) use ($party): string {
                $bring = $guest->rsvp === Rsvp::Yes ? $guest->bringSummary() : null;

                return match (true) {
                    $guest->rsvp !== Rsvp::Yes => "Tu viens ? {$party->host->name} attend ta réponse",
                    $bring !== null => "Tu ramènes : {$bring}",
                    default => '',
                };
            })
            ->each(fn (Collection $same, string $detail) => self::deliver(User::whereIn('id', $same->pluck('user_id')->unique())->get(), [
                'key' => "tomorrow:{$party->id}",
                'kind' => 'message',
                'title' => "C’est demain : {$party->title}",
                'detail' => $detail ?: ($place ?: "{$party->host->name} t’attend"),
                'actor' => self::actor($party->host->name, 'lime'),
                'href' => "/c/{$party->link}",
            ]));
    }

    /**
     * Un mot de l'organisateur à ses invités qui ont un compte.
     *
     * @param  iterable<int>  $userIds
     */
    public static function hostMessage(Party $party, PartyMessage $message, iterable $userIds): void
    {
        self::deliver(User::whereIn('id', collect($userIds)->unique())->get(), [
            'key' => "message:{$message->id}",
            'kind' => 'message',
            'title' => "{$party->host->name} · {$party->title}",
            'detail' => Str::limit($message->body, 140),
            'actor' => self::actor($party->host->name, 'lime'),
            'href' => "/c/{$party->link}",
        ]);
    }

    /** Le message est supprimé : il disparaît aussi des comptes. */
    public static function forgetMessage(PartyMessage $message): void
    {
        DatabaseNotification::query()
            ->where('type', ActivityNotification::class)
            ->where('data->key', "message:{$message->id}")
            ->delete();
    }

    /**
     * Un contenu est signalé : l'organisateur peut le retirer. On ne lui dit pas par qui.
     */
    public static function reported(Party $party, Report $report): void
    {
        $isPhoto = $report->subject === Report::PHOTO;

        self::record($party->host, null, [
            'key' => "report:{$report->subject}:{$report->subject_id}",
            'kind' => 'report',
            'title' => ($isPhoto ? 'Une photo' : 'Un message')." de {$report->author_name} ".($isPhoto ? 'a été signalée' : 'a été signalé'),
            'detail' => "{$party->title} · {$report->reason->label()}",
            'actor' => null,
            'href' => $isPhoto ? "/soiree/{$party->id}/photos" : "/c/{$party->link}/discussion",
        ]);
    }

    /**
     * La soirée est annulée : son lien ne mène plus nulle part, la ligne ouvre l'accueil.
     *
     * @param  Collection<int, int>  $userIds
     */
    public static function partyCancelled(Party $party, string $by, Collection $userIds, ?string $when): void
    {
        self::deliver(User::whereIn('id', $userIds)->get(), [
            'key' => "cancelled:{$party->id}",
            'kind' => 'message',
            'title' => "« {$party->title} » est annulée",
            'detail' => $when ? "{$by} a annulé la soirée du {$when}" : "{$by} a annulé la soirée",
            'actor' => self::actor($by, 'lime'),
            'href' => '/',
        ]);
    }

    /** La soirée ou le tirage n'existe plus : les relances et messages reçus par les invités mèneraient à une page vide. */
    public static function forgetLink(string $href): void
    {
        DatabaseNotification::query()
            ->where('type', ActivityNotification::class)
            ->where(fn ($query) => $query
                ->where('data->href', $href)
                ->orWhere('data->href', 'like', $href.'/%'))
            ->delete();
    }

    /**
     * Efface les lignes qui mènent à une soirée, un tirage ou une liste supprimés (« /soiree/<id> », « /tirage/<id> », « /liste/<id> »).
     */
    public static function forget(User $host, string $href): void
    {
        $host->notifications()
            ->where('type', ActivityNotification::class)
            ->where(fn ($query) => $query
                ->where('data->href', $href)
                ->orWhere('data->href', 'like', $href.'/%'))
            ->delete();
    }

    /**
     * @param  array{key: string, kind: string, title: string, detail: string, actor: array{name: string, initials: string, color: string}|null, href: string}  $activity
     */
    private static function record(User $host, ?int $actorUserId, array $activity): void
    {
        // L'organisateur qui agit lui-même (il répond à sa soirée, ouvre son tirage) : rien à signaler.
        if ($actorUserId === $host->id) {
            return;
        }

        $replaced = $host->unreadNotifications()
            ->where('type', ActivityNotification::class)
            ->where('data->key', $activity['key'])
            ->where('created_at', '>=', now()->subMinutes(self::MERGE_MINUTES))
            ->delete();

        // Une personne qui change d'avis dans la demi-heure ne fait pas vibrer le téléphone une 2e fois.
        self::deliver(collect([$host]), $activity, push: $replaced === 0);
    }

    /**
     * Ajoute la ligne dans l'activité de chaque compte, et prévient leurs téléphones en un seul envoi.
     *
     * @param  Collection<int, User>  $users
     * @param  array{key: string, kind: string, title: string, detail: string, actor: array{name: string, initials: string, color: string}|null, href: string}  $activity
     */
    private static function deliver(Collection $users, array $activity, bool $push = true): void
    {
        Notification::send($users, new ActivityNotification($activity));

        if ($push) {
            $unread = $users->mapWithKeys(fn (User $user): array => [
                $user->id => $user->unreadNotifications()->where('type', ActivityNotification::class)->count(),
            ]);
            Push::send($users->pluck('id')->all(), $activity['title'], $activity['detail'], ['href' => $activity['href']], $unread->all());
        }
    }

    private static function giftDetail(Party $party): string
    {
        return $party->gift_for ? "Cadeau de {$party->gift_for} · {$party->title}" : "Cadeau commun · {$party->title}";
    }

    /**
     * @return array{name: string, initials: string, color: string}
     */
    private static function actor(string $name, string $color): array
    {
        $parts = preg_split('/\s+/', trim($name)) ?: [];
        $initials = count($parts) > 1 ? mb_substr($parts[0], 0, 1).mb_substr($parts[1], 0, 1) : mb_substr($name, 0, 2);

        return ['name' => $name, 'initials' => mb_strtoupper($initials), 'color' => $color];
    }
}
