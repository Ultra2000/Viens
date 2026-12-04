<?php

namespace App\Support;

use App\Models\ChatMessage;
use App\Models\Guest;
use App\Models\Party;
use Illuminate\Http\Request;

/**
 * Qui parle dans la discussion : l'organisateur (connecté), ou un invité qui a répondu.
 */
final readonly class ChatMember
{
    private function __construct(public Party $party, public ?Guest $guest) {}

    /** null : ni l'organisateur, ni un invité de la soirée. */
    public static function fromRequest(Party $party, Request $request): ?self
    {
        if ($request->user('sanctum')?->id === $party->user_id) {
            return new self($party, null);
        }

        $guest = Guest::fromRequest($party, $request);

        return $guest ? new self($party, $guest) : null;
    }

    public function isHost(): bool
    {
        return $this->guest === null;
    }

    public function name(): string
    {
        return $this->guest?->name ?? $this->party->host->name;
    }

    public function color(): string
    {
        return $this->guest?->color ?? 'lime';
    }

    public function userId(): ?int
    {
        return $this->isHost() ? $this->party->user_id : $this->guest->user_id;
    }

    /** La clé de ses votes aux sondages. */
    public function voter(): string
    {
        return $this->isHost() ? 'host' : "guest:{$this->guest->id}";
    }

    public function wrote(ChatMessage $message): bool
    {
        return $message->kind !== ChatMessage::EVENT
            && ($this->isHost() ? $message->by_host : $message->guest_id === $this->guest->id);
    }

    /**
     * Les champs d'un message qu'il écrit.
     *
     * @return array{guest_id: int|null, by_host: bool, author_name: string, author_color: string}
     */
    public function authorFields(): array
    {
        return [
            'guest_id' => $this->guest?->id,
            'by_host' => $this->isHost(),
            'author_name' => $this->name(),
            'author_color' => $this->color(),
        ];
    }
}
