<?php

namespace App\Http\Resources;

use App\Models\PartyMessage;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Un message de l'organisateur. Format du type PartyMessage de l'app.
 *
 * @mixin PartyMessage
 */
class PartyMessageResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'body' => $this->body,
            'at' => $this->created_at->toIso8601String(),
        ];
    }
}
