<?php

namespace App\Http\Resources;

use App\Models\ChatMessage;
use App\Models\ChatPollOption;
use App\Support\ChatMember;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Un message de la discussion, vu par un membre (mine : c'est le sien ; le choix qu'il a voté).
 * Les sondages doivent être chargés avec leurs choix et leurs votes.
 *
 * @mixin ChatMessage
 */
class ChatMessageResource extends JsonResource
{
    public function __construct(ChatMessage $message, private ChatMember $member)
    {
        parent::__construct($message);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'kind' => $this->kind,
            'body' => $this->body,
            'author' => [
                'name' => $this->author_name,
                'initials' => $this->authorInitials(),
                'color' => $this->author_color,
            ],
            'byHost' => $this->by_host,
            'mine' => $this->member->wrote($this->resource),
            // Pour bloquer l'auteur (organisateur) ou le masquer (invité).
            'guestId' => $this->member->isHost() && $this->guest_id ? (string) $this->guest_id : null,
            'canHide' => ! $this->member->isHost() && $this->guest_id !== null && $this->guest_id !== $this->member->guest->id,
            'at' => $this->created_at->toIso8601String(),
            'poll' => $this->kind === ChatMessage::POLL ? $this->poll() : null,
        ];
    }

    /**
     * @return array{total: int, options: list<array{id: string, label: string, votes: int, mine: bool}>}
     */
    private function poll(): array
    {
        $mine = $this->votes->firstWhere('voter', $this->member->voter())?->chat_poll_option_id;
        $byOption = $this->votes->countBy('chat_poll_option_id');

        return [
            'total' => $this->votes->count(),
            'options' => $this->options->map(fn (ChatPollOption $option): array => [
                'id' => (string) $option->id,
                'label' => $option->label,
                'votes' => $byOption->get($option->id, 0),
                'mine' => $option->id === $mine,
            ])->values()->all(),
        ];
    }
}
