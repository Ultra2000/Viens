<?php

namespace Database\Factories;

use App\Enums\PosterColor;
use App\Models\Pot;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Pot>
 */
class PotFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'title' => 'Le pot de départ de Léa',
            'for_name' => 'Léa',
            'occasion' => 'depart',
            'color' => PosterColor::Lime,
            'goal' => 150,
            'url' => 'https://lydia-app.com/pots/exemple',
            'deadline_on' => null,
            'note' => null,
        ];
    }
}
