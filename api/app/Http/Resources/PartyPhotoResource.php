<?php

namespace App\Http\Resources;

use App\Models\Guest;
use App\Models\PartyPhoto;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Une photo de la soirée. Le format suit le type PartyPhoto de l'app (src/data/types.ts).
 *
 * @mixin PartyPhoto
 */
class PartyPhotoResource extends JsonResource
{
    public function __construct(PartyPhoto $photo, private ?Guest $viewer = null, private bool $viewerIsHost = false)
    {
        parent::__construct($photo);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'url' => $this->url(),
            'thumbUrl' => $this->thumbUrl(),
            'width' => $this->width,
            'height' => $this->height,
            'author' => [
                'name' => $this->author_name,
                'initials' => $this->authorInitials(),
                'color' => $this->author_color,
            ],
            'byHost' => $this->by_host,
            'inAlbum' => $this->in_album,
            // Je peux la supprimer : c'est la mienne, ou je suis l'organisateur.
            'mine' => $this->viewerIsHost || ($this->viewer !== null && $this->guest_id === $this->viewer->id),
            // Pour bloquer l'auteur (organisateur), le masquer (invité) ou signaler la photo (sauf la sienne).
            'guestId' => $this->viewerIsHost && $this->guest_id ? (string) $this->guest_id : null,
            'canHide' => $this->viewer !== null && $this->guest_id !== null && $this->guest_id !== $this->viewer->id,
            'canReport' => $this->viewerIsHost ? ! $this->by_host : ($this->viewer === null || $this->guest_id !== $this->viewer->id),
            'at' => $this->created_at->toIso8601String(),
        ];
    }
}
