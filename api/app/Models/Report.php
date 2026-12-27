<?php

namespace App\Models;

use App\Enums\ReportReason;
use App\Support\ReportDesk;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Prunable;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Un message, une photo ou une soirée signalé par quelqu'un qui y a accès.
 */
#[Fillable(['party_id', 'subject', 'subject_id', 'author_name', 'by_host', 'excerpt', 'reason', 'reporter', 'author_user_id', 'author_guest_id'])]
class Report extends Model
{
    use Prunable;

    public const MESSAGE = 'message';

    public const PHOTO = 'photo';

    public const PARTY = 'party';

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'by_host' => 'boolean',
            'handled_at' => 'datetime',
            'reason' => ReportReason::class,
        ];
    }

    /**
     * Effacés après un an.
     *
     * @return Builder<Report>
     */
    public function prunable(): Builder
    {
        return static::query()->where('created_at', '<=', now()->subYear());
    }

    /**
     * @return BelongsTo<Party, $this>
     */
    public function party(): BelongsTo
    {
        return $this->belongsTo(Party::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function authorUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_user_id');
    }

    /**
     * @return BelongsTo<Guest, $this>
     */
    public function authorGuest(): BelongsTo
    {
        return $this->belongsTo(Guest::class, 'author_guest_id');
    }

    /** Ce que l'éditeur a décidé. */
    public function decisionLabel(): string
    {
        return match ($this->decision) {
            ReportDesk::REMOVED => 'contenu retiré',
            ReportDesk::EXCLUDED => 'auteur exclu',
            default => 'laissé en ligne',
        };
    }

    /** « Un message de Tom », « La soirée de Camille ». */
    public function describe(): string
    {
        return match ($this->subject) {
            self::PHOTO => 'Une photo',
            self::PARTY => 'La soirée',
            default => 'Un message',
        }." de {$this->author_name}";
    }
}
