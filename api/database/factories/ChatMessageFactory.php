<?php

namespace Database\Factories;

use App\Models\ChatMessage;
use App\Models\Guest;
use App\Models\Party;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ChatMessage>
 */
class ChatMessageFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'party_id' => Party::factory(),
            'guest_id' => null,
            'by_host' => false,
            'author_name' => fake()->firstName(),
            'author_color' => 'lilac',
            'kind' => ChatMessage::TEXT,
            'body' => fake()->sentence(),
        ];
    }

    /** Écrit par cet invité. */
    public function by(Guest $guest): static
    {
        return $this->state([
            'party_id' => $guest->party_id,
            'guest_id' => $guest->id,
            'author_name' => $guest->name,
            'author_color' => $guest->color,
        ]);
    }

    /** Un sondage, avec ses choix. */
    public function poll(string $question, array $labels): static
    {
        return $this->state(['kind' => ChatMessage::POLL, 'body' => $question])
            ->afterCreating(function (ChatMessage $message) use ($labels): void {
                $message->options()->createMany(collect($labels)->map(fn (string $label, int $i): array => [
                    'label' => $label,
                    'position' => $i,
                ])->all());
            });
    }
}
