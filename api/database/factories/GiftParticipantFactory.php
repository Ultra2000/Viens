<?php

namespace Database\Factories;

use App\Enums\PosterColor;
use App\Models\GiftExchange;
use App\Models\GiftParticipant;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<GiftParticipant>
 */
class GiftParticipantFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'gift_exchange_id' => GiftExchange::factory(),
            'name' => fake()->unique()->firstName(),
            'color' => fake()->randomElement(PosterColor::cases())->value,
            'position' => 0,
        ];
    }
}
