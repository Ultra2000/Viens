<?php

namespace Database\Factories;

use App\Models\Party;
use App\Models\PartyMessage;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<PartyMessage>
 */
class PartyMessageFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'party_id' => Party::factory(),
            'body' => fake()->randomElement([
                'On commence à 21h finalement !',
                'Pensez à prendre un pull, on sera sur le balcon.',
                'Interphone en panne : appelez-moi en arrivant.',
            ]),
        ];
    }
}
