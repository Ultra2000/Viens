<?php

namespace App\Models;

use Database\Factories\ChatMessageFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Un message de la discussion d'une soirée.
 * kind : « text » (un message), « event » (« Yanis ramène le dessert ») ou « poll » (body : la question).
 */
#[Fillable(['guest_id', 'by_host', 'author_name', 'author_color', 'kind', 'body', 'pinned_at'])]
class ChatMessage extends Model
{
    /** @use HasFactory<ChatMessageFactory> */
    use HasFactory;

    public const TEXT = 'text';

    public const EVENT = 'event';

    public const POLL = 'poll';

    /** Nombre de messages renvoyés (les plus récents). */
    public const SHOWN = 150;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'by_host' => 'boolean',
            'pinned_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Party, $this>
     */
    public function party(): BelongsTo
    {
        return $this->belongsTo(Party::class);
    }

    /**
     * @return BelongsTo<Guest, $this>
     */
    public function guest(): BelongsTo
    {
        return $this->belongsTo(Guest::class);
    }

    /**
     * @return HasMany<ChatPollOption, $this>
     */
    public function options(): HasMany
    {
        return $this->hasMany(ChatPollOption::class)->orderBy('position');
    }

    /**
     * @return HasMany<ChatPollVote, $this>
     */
    public function votes(): HasMany
    {
        return $this->hasMany(ChatPollVote::class);
    }

    /** Deux lettres pour l'avatar. */
    public function authorInitials(): string
    {
        $parts = preg_split('/\s+/', trim($this->author_name)) ?: [];
        $letters = count($parts) > 1
            ? mb_substr($parts[0], 0, 1).mb_substr($parts[1], 0, 1)
            : mb_substr($this->author_name, 0, 2);

        return mb_strtoupper($letters);
    }
}
