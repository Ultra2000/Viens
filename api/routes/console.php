<?php

use App\Models\PartyPhoto;
use App\Models\Report;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Photos hors album : on prévient un mois avant, puis on les efface un an après la soirée.
// Les signalements sont effacés après un an.
// En production, il faut lancer le planificateur (cron : php artisan schedule:run chaque minute).
Schedule::command('photos:warn-expiry')->dailyAt('10:00')->timezone('Europe/Paris');
Schedule::command('model:prune', ['--model' => [PartyPhoto::class, Report::class]])->dailyAt('04:00')->timezone('Europe/Paris');

// Le rappel de la veille. Plusieurs passages dans la soirée, au cas où l'un manque : chaque soirée n'est rappelée qu'une fois.
Schedule::command('parties:remind')->cron('0 17-20 * * *')->timezone('Europe/Paris');
