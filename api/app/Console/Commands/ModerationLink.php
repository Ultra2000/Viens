<?php

namespace App\Console\Commands;

use App\Models\Report;
use App\Support\ReportDesk;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('moderation:link')]
#[Description('Donne le lien privé vers la liste des signalements')]
class ModerationLink extends Command
{
    public function handle(): int
    {
        $this->info(Report::query()->whereNull('handled_at')->count().' signalement(s) à traiter.');
        $this->line(ReportDesk::listLink());
        $this->comment('Ce lien donne le droit de retirer des contenus : ne le partage pas.');

        return self::SUCCESS;
    }
}
