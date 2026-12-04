<?php

namespace Database\Factories;

use App\Models\Party;
use App\Models\PartyPhoto;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<PartyPhoto>
 */
class PartyPhotoFactory extends Factory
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
            'author_name' => fake()->firstName(),
            'author_color' => 'pink',
            'path' => 'photos/test/'.fake()->uuid().'.jpg',
            'width' => 1600,
            'height' => 1200,
        ];
    }

    public function inAlbum(): static
    {
        return $this->state(fn (): array => ['in_album' => true]);
    }
}
