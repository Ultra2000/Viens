<?php

namespace Database\Factories;

use App\Models\BringItem;
use App\Models\Party;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<BringItem>
 */
class BringItemFactory extends Factory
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
            'label' => fake()->randomElement(['Chips', 'Dessert', 'Boissons soft', 'Glaçons', 'Enceinte']),
            'guest_id' => null,
            'position' => 0,
        ];
    }
}
