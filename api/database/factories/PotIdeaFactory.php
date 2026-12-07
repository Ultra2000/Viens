<?php

namespace Database\Factories;

use App\Models\Pot;
use App\Models\PotIdea;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<PotIdea>
 */
class PotIdeaFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'pot_id' => Pot::factory(),
            'label' => fake()->words(3, true),
        ];
    }
}
