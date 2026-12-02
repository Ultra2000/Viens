<?php

namespace Database\Factories;

use App\Enums\PartyKind;
use App\Enums\PosterColor;
use App\Models\Party;
use App\Models\PartyDateOption;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Party>
 */
class PartyFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'title' => fake()->randomElement(['Crémaillère', 'Mon anniv', 'Afterwork', 'Soirée jeux']),
            'color' => fake()->randomElement(PosterColor::cases()),
            'kind' => fake()->randomElement(PartyKind::cases()),
            'starts_at' => now()->addDays(10)->setTime(20, 0),
            'place' => 'Chez moi',
            'city' => fake()->city(),
            'address' => fake()->streetAddress(),
            'description' => fake()->sentence(),
            'bring_enabled' => true,
            'kitty_enabled' => false,
        ];
    }

    /**
     * Date encore en sondage, avec trois dates proposées.
     */
    public function poll(): static
    {
        return $this->state(['starts_at' => null])
            ->has(PartyDateOption::factory()->count(3)->sequence(
                ['starts_at' => now()->addDays(9)->setTime(20, 0)],
                ['starts_at' => now()->addDays(10)->setTime(20, 0)],
                ['starts_at' => now()->addDays(17)->setTime(20, 0)],
            ), 'dateOptions');
    }
}
