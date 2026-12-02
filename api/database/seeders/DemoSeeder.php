<?php

namespace Database\Seeders;

use App\Enums\PartyKind;
use App\Enums\PosterColor;
use App\Enums\Rsvp;
use App\Models\Guest;
use App\Models\Party;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;

/**
 * Les données des maquettes : la crémaillère de Fréjus, les 25 ans d'Inès et la raclette de Yanis.
 * Liens de démo : /c/k7x2 (invitation) et /c/r4cl (sondage).
 */
class DemoSeeder extends Seeder
{
    /** Doit correspondre à EXPO_PUBLIC_DEMO_TOKEN côté app. */
    public const DEMO_TOKEN = 'viens-demo-frejus';

    /** Les heures de démo sont des heures de Paris ; la base reste en UTC. */
    private const TZ = 'Europe/Paris';

    public function run(): void
    {
        $frejus = User::factory()->device()->create(['name' => 'Fréjus']);
        $ines = User::factory()->device()->create(['name' => 'Inès']);
        $yanis = User::factory()->device()->create(['name' => 'Yanis']);

        $this->cremaillere($frejus);
        $this->inesBirthday($ines, $frejus);
        $this->raclette($yanis);

        // En local seulement : un jeton fixe, connu de l'app (bouton « Compte démo »).
        if (app()->isLocal()) {
            $frejus->tokens()->create([
                'name' => 'demo',
                'token' => hash('sha256', self::DEMO_TOKEN),
                'abilities' => ['*'],
            ]);
            $this->command?->info('Jeton de démo de Fréjus : '.self::DEMO_TOKEN);
        }
    }

    private function cremaillere(User $host): void
    {
        $party = $this->party($host, [
            'code' => 'k7x2',
            'title' => 'Crémaillère',
            'color' => PosterColor::Pink,
            'kind' => PartyKind::Cremaillere,
            'starts_at' => Carbon::parse('2026-12-12 20:00', self::TZ)->utc(),
            'place' => 'Chez Fréjus',
            'city' => 'Juvisy-sur-Orge',
            'address' => '[ADRESSE EXACTE], Juvisy-sur-Orge',
            'description' => 'Nouvel appart ! On fête ça : musique, bonne bouffe et visite guidée du balcon.',
        ]);

        $guests = collect([
            ['Ines', 'yes', null, 'lime'], ['Yanis', 'yes', null, 'lilac'], ['Sarah', 'yes', null, 'pink'],
            ['Mehdi', 'yes', 'Vient avec +1', 'tangerine'], ['Awa', 'maybe', 'Répondu hier', 'lime'],
            ['Léa', 'yes', 'Arrive vers 22h', 'lilac'], ['Kevin', 'maybe', null, 'pink'],
            ['Lucas', 'no', 'Déjà pris ce soir-là', 'white'], ['Tom', 'yes', null, 'tangerine'],
            ['Jade', 'yes', null, 'lime'], ['Hugo', 'maybe', null, 'lilac'], ['Nina', 'yes', null, 'pink'],
            ['Rayan', 'yes', null, 'tangerine'], ['Emma', 'maybe', null, 'lime'], ['Chloé', 'no', null, 'lilac'],
            ['Sami', 'yes', null, 'pink'], ['Manon', 'yes', null, 'tangerine'], ['Noah', 'yes', null, 'lime'],
        ])->mapWithKeys(fn (array $row): array => [$row[0] => Guest::factory()->for($party)->create([
            'name' => $row[0],
            'rsvp' => Rsvp::from($row[1]),
            'note' => $row[2],
            'color' => $row[3],
        ])]);

        $taken = ['Chips' => 'Ines', 'Dessert' => 'Yanis', 'Enceinte' => 'Sarah', 'Boissons soft' => null, 'Glaçons' => null];
        foreach (array_keys($taken) as $position => $label) {
            $item = $party->items()->create(['label' => $label, 'position' => $position]);
            if ($taken[$label]) {
                $guest = $guests[$taken[$label]];
                $item->guest()->associate($guest)->save();
                $guest->update(['note' => 'Ramène : '.mb_strtolower($label)]);
            }
        }
    }

    private function inesBirthday(User $host, User $frejus): void
    {
        $party = $this->party($host, [
            'code' => 'ines25',
            'title' => "Les 25 ans d'Inès",
            'color' => PosterColor::Lime,
            'kind' => PartyKind::Anniv,
            'starts_at' => Carbon::parse('2026-12-18 21:00', self::TZ)->utc(),
            'place' => 'Un bar à Bastille',
            'city' => 'Paris 11e',
            'address' => '[NOM DU BAR], Paris 11e',
            'description' => 'Un quart de siècle, ça se fête. Venez comme vous êtes, partez quand vous voulez.',
            'kitty_enabled' => true,
        ]);

        $me = Guest::factory()->for($party)->for($frejus)->create(['name' => 'Fréjus', 'rsvp' => Rsvp::Yes, 'color' => 'lime']);
        $party->items()->create(['label' => 'Le gâteau', 'position' => 0])->guest()->associate($me)->save();
    }

    private function raclette(User $host): void
    {
        $party = $this->party($host, [
            'code' => 'r4cl',
            'title' => 'Soirée raclette',
            'color' => PosterColor::Lime,
            'kind' => PartyKind::Autre,
            'starts_at' => null,
            'place' => null,
            'city' => 'Montreuil',
            'description' => "La date n'est pas encore fixée. Coche tous les soirs où tu es dispo, Yanis choisira celui qui arrange le plus de monde.",
            'bring_enabled' => false,
        ]);

        [$friday, $saturday, $nextSaturday] = collect(['2026-12-11 20:00', '2026-12-12 20:00', '2026-12-19 20:00'])
            ->map(fn (string $date) => $party->dateOptions()->create(['starts_at' => Carbon::parse($date, self::TZ)->utc()]))
            ->all();

        $votes = [
            [$friday, $saturday], [$saturday], [$saturday, $nextSaturday], [$friday, $saturday], [$saturday],
            [$saturday, $nextSaturday], [$friday], [], [],
        ];
        foreach ($votes as $options) {
            Guest::factory()->for($party)->create(['rsvp' => null])
                ->votes()->attach(collect($options)->pluck('id'));
        }
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    private function party(User $host, array $attributes): Party
    {
        $party = new Party([...$attributes, 'bring_enabled' => $attributes['bring_enabled'] ?? true, 'kitty_enabled' => $attributes['kitty_enabled'] ?? false]);
        $party->code = $attributes['code'];
        $party->host()->associate($host);
        $party->save();

        return $party;
    }
}
