<?php

namespace Database\Factories;

use App\Models\Party;
use App\Models\PartyDateOption;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<PartyDateOption>
 */
class PartyDateOptionFactory extends Factory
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
            'starts_at' => now()->addDays(fake()->numberBetween(3, 30))->setTime(20, 0),
        ];
    }
}
