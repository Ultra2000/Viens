<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Un choix d'un sondage de la discussion (« Pizzas »).
 */
#[Fillable(['label', 'position'])]
class ChatPollOption extends Model
{
    public $timestamps = false;

    /**
     * @return BelongsTo<ChatMessage, $this>
     */
    public function message(): BelongsTo
    {
        return $this->belongsTo(ChatMessage::class, 'chat_message_id');
    }

    /**
     * @return HasMany<ChatPollVote, $this>
     */
    public function votes(): HasMany
    {
        return $this->hasMany(ChatPollVote::class);
    }
}
