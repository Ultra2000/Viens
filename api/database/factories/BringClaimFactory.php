<?php

namespace Database\Factories;

use App\Models\BringClaim;
use App\Models\BringItem;
use App\Models\Guest;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<BringClaim>
 */
class BringClaimFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'bring_item_id' => BringItem::factory(),
            'guest_id' => Guest::factory(),
            'quantity' => 1,
        ];
    }
}
