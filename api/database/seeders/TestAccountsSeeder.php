<?php

namespace Database\Seeders;

use App\Enums\PartyKind;
use App\Enums\PosterColor;
use App\Enums\Rsvp;
use App\Models\Guest;
use App\Models\Party;
use App\Models\User;
use App\Support\PhotoStorage;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Quatre comptes pour essayer l'app à la main, sans toucher au reste de la base.
 * À relancer pour repartir de zéro : php artisan db:seed --class=TestAccountsSeeder
 * Les jetons sont repris dans l'app (src/data/testAccounts.ts). En local seulement.
 */
class TestAccountsSeeder extends Seeder
{
    /** Prénom => e-mail. Le domaine .test est réservé : aucun e-mail ne peut partir. */
    public const ACCOUNTS = [
        'Camille' => 'camille@kichill.test',
        'Tom' => 'tom@kichill.test',
        'Lina' => 'lina@kichill.test',
        'Sacha' => 'sacha@kichill.test',
    ];

    private const TZ = 'Europe/Paris';

    public static function token(string $name): string
    {
        return 'kichill-test-'.mb_strtolower($name);
    }

    public function run(): void
    {
        if (! app()->environment('local', 'testing')) {
            throw new RuntimeException('Comptes de test : en local seulement.');
        }

        $old = User::whereIn('email', self::ACCOUNTS)->get();
        $oldParties = Party::whereIn('user_id', $old->pluck('id'))->get(['id']);

        DB::transaction(function () use ($old): void {
            $old->each(function (User $user): void {
                $user->notifications()->delete();
                $user->tokens()->delete();
                $user->delete();
            });

            $users = collect(self::ACCOUNTS)->map(function (string $email, string $name): User {
                $user = User::factory()->create(['name' => $name, 'email' => $email]);
                $user->tokens()->create([
                    'name' => 'demo',
                    'token' => hash('sha256', self::token($name)),
                    'abilities' => ['*'],
                ]);

                return $user;
            });

            $this->upcoming($users['Camille'], $users['Tom'], $users['Lina']);
            $this->poll($users['Lina'], $users['Camille'], $users['Tom']);
            $this->finished($users['Tom'], $users['Camille'], $users['Lina']);
            $this->wishlistAndPot($users['Camille'], $users['Tom']);
        });

        $oldParties->each(fn (Party $party) => PhotoStorage::forget($party));
    }

    /** Camille organise, dans 7 jours : Tom vient, Lina hésite. */
    private function upcoming(User $host, User $tom, User $lina): void
    {
        $party = $this->party($host, 'testa', [
            'title' => 'Crémaillère de Camille',
            'color' => PosterColor::Pink,
            'kind' => PartyKind::Cremaillere,
            'starts_at' => $this->at(7, 20),
            'place' => 'Chez Camille',
            'city' => 'Lyon',
            'address' => '12 rue des Lilas, code 4821',
            'description' => 'Nouvel appart ! Venez comme vous êtes.',
            'bring_enabled' => true,
            'kitty_enabled' => true,
            'kitty_url' => 'https://example.com/cagnotte',
            'max_plus_ones' => 2,
        ]);

        $guest = $this->guest($party, $tom, Rsvp::Yes, 'lime');
        $this->guest($party, $lina, Rsvp::Maybe, 'lilac');

        foreach (['Chips', 'Boissons', 'Dessert', 'Glaçons'] as $position => $label) {
            $party->items()->create(['label' => $label, 'quantity' => $label === 'Boissons' ? 3 : 1, 'position' => $position]);
        }

        $party->chatMessages()->create([
            'guest_id' => $guest->id, 'author_name' => 'Tom', 'author_color' => 'lime', 'kind' => 'text',
            'body' => 'Trop hâte ! Je ramène une enceinte.',
        ]);
    }

    /** Lina propose trois dates : Tom en a coché deux, aucune ne va à Camille. */
    private function poll(User $host, User $camille, User $tom): void
    {
        $party = $this->party($host, 'testb', [
            'title' => 'Raclette chez Lina',
            'color' => PosterColor::Lime,
            'kind' => PartyKind::Autre,
            'starts_at' => null,
            'city' => 'Lyon',
            'description' => 'Coche tous les soirs où tu es dispo.',
        ]);

        $dates = collect([10, 11, 17])->map(fn (int $days) => $party->dateOptions()->create(['starts_at' => $this->at($days, 20)]));

        $this->guest($party, $camille, null, 'pink');
        $this->guest($party, $tom, null, 'lime')->votes()->attach($dates->take(2)->pluck('id'));
    }

    /** La soirée de Tom, il y a deux jours : pour les photos et les souvenirs. */
    private function finished(User $host, User $camille, User $lina): void
    {
        $party = $this->party($host, 'testc', [
            'title' => 'Anniv de Tom',
            'color' => PosterColor::Tangerine,
            'kind' => PartyKind::Anniv,
            'starts_at' => $this->at(-2, 20),
            'place' => 'Chez Tom',
            'city' => 'Lyon',
            'description' => 'Merci à tous d’être venus !',
        ]);

        $this->guest($party, $camille, Rsvp::Yes, 'pink');
        $this->guest($party, $lina, Rsvp::Yes, 'lilac');
    }

    private function wishlistAndPot(User $camille, User $tom): void
    {
        $wishlist = $camille->wishlists()->create([
            'title' => 'Mes 30 ans', 'color' => PosterColor::Lilac, 'occasion' => 'anniversaire',
            'occasion_on' => $this->at(30, 12)->toDateString(),
        ]);
        foreach (['Un livre de cuisine', 'Une plante', 'Un plaid'] as $position => $label) {
            $wishlist->items()->create(['label' => $label, 'position' => $position]);
        }

        $pot = $tom->pots()->create([
            'title' => 'Les 30 ans de Camille', 'for_name' => 'Camille', 'occasion' => 'anniversaire',
            'color' => PosterColor::Pink, 'goal' => 100, 'deadline_on' => $this->at(28, 12)->toDateString(),
        ]);
        foreach (['Un vélo', 'Un week-end'] as $label) {
            $pot->ideas()->create(['label' => $label]);
        }
    }

    private function at(int $days, int $hour): Carbon
    {
        return Carbon::now(self::TZ)->addDays($days)->setTime($hour, 0)->utc();
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    private function party(User $host, string $code, array $attributes): Party
    {
        $party = new Party([...['bring_enabled' => false, 'kitty_enabled' => false], ...$attributes]);
        $party->code = $code;
        $party->host()->associate($host);
        $party->save();

        return $party;
    }

    private function guest(Party $party, User $user, ?Rsvp $rsvp, string $color): Guest
    {
        return Guest::factory()->for($party)->for($user)->create(['name' => $user->name, 'rsvp' => $rsvp, 'color' => $color]);
    }
}
