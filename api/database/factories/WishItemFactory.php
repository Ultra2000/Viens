<?php

namespace Database\Factories;

use App\Models\WishItem;
use App\Models\Wishlist;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<WishItem>
 */
class WishItemFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'wishlist_id' => Wishlist::factory(),
            'label' => fake()->words(3, true),
            'url' => null,
            'price' => fake()->numberBetween(10, 80),
            'position' => 0,
        ];
    }

    /** Déjà réservé par un ami (jeton inconnu du test). */
    public function taken(): static
    {
        return $this->state(fn (): array => [
            'reserver_token_hash' => WishItem::hashToken(WishItem::newToken()),
            'reserved_at' => now(),
        ]);
    }
}
