<?php

namespace Database\Factories;

use App\Enums\PosterColor;
use App\Models\User;
use App\Models\Wishlist;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Wishlist>
 */
class WishlistFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'title' => 'Mes 30 ans',
            'occasion' => 'anniversaire',
            'color' => PosterColor::Pink,
            'occasion_on' => now()->addDays(15)->toDateString(),
            'note' => null,
        ];
    }
}
