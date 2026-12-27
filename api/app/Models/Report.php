<?php

namespace App\Models;

use App\Enums\ReportReason;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Prunable;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Un message ou une photo signalé par un membre de la soirée.
 */
#[Fillable(['party_id', 'subject', 'subject_id', 'author_name', 'by_host', 'excerpt', 'reason', 'reporter'])]
class Report extends Model
{
    use Prunable;

    public const MESSAGE = 'message';

    public const PHOTO = 'photo';

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'by_host' => 'boolean',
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
}
