<?php

namespace Database\Factories;

use App\Models\Pot;
use App\Models\PotContribution;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<PotContribution>
 */
class PotContributionFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'pot_id' => Pot::factory(),
            'name' => fake()->firstName(),
            'color' => 'pink',
            'amount' => 20,
            'token_hash' => PotContribution::hashToken(PotContribution::newToken()),
        ];
    }
}
