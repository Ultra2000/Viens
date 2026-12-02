<?php

namespace Database\Factories;

use App\Enums\PosterColor;
use App\Enums\Rsvp;
use App\Models\Guest;
use App\Models\Party;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Guest>
 */
class GuestFactory extends Factory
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
            'name' => fake()->firstName(),
            'color' => fake()->randomElement(PosterColor::cases())->value,
            'rsvp' => Rsvp::Yes,
            'note' => null,
            'token_hash' => hash('sha256', Str::random(48)),
        ];
    }

    public function rsvp(Rsvp $rsvp): static
    {
        return $this->state(['rsvp' => $rsvp]);
    }

    /**
     * Invité dont on connaît le jeton en clair (pour les tests).
     */
    public function withToken(string $token): static
    {
        return $this->state(['token_hash' => hash('sha256', $token)]);
    }
}
