<?php

namespace Database\Factories;

use App\Enums\GiftTheme;
use App\Models\GiftExchange;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<GiftExchange>
 */
class GiftExchangeFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'title' => 'Noël entre potes',
            'theme' => GiftTheme::Noel,
            'budget' => 20,
            'exchange_at' => now()->addDays(20)->setTime(20, 0),
        ];
    }
}
