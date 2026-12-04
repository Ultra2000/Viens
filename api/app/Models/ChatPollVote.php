<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Le vote d'une personne à un sondage de la discussion. voter : « host » ou « guest:<id> ».
 */
#[Fillable(['chat_message_id', 'chat_poll_option_id', 'voter'])]
class ChatPollVote extends Model
{
    /**
     * @return BelongsTo<ChatPollOption, $this>
     */
    public function option(): BelongsTo
    {
        return $this->belongsTo(ChatPollOption::class, 'chat_poll_option_id');
    }
}
