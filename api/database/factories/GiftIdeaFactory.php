<?php

namespace Database\Factories;

use App\Models\GiftIdea;
use App\Models\Party;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<GiftIdea>
 */
class GiftIdeaFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'party_id' => Party::factory(),
            'label' => fake()->randomElement(['Appareil photo instantané', 'Week-end bien-être', 'Platine vinyle']),
        ];
    }
}
