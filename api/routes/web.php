<?php

use App\Http\Controllers\AccountDeletionController;
use App\Http\Controllers\ReportDeskController;
use Illuminate\Support\Facades\Route;

// Supprimer son compte sans l'app : lien public demandé par Google Play.
Route::prefix('supprimer-mon-compte')->name('account.deletion')->group(function () {
    Route::get('/', [AccountDeletionController::class, 'form']);
    Route::post('/', [AccountDeletionController::class, 'send'])->middleware('throttle:auth')->name('.send');
    Route::middleware('signed')->group(function () {
        Route::get('{user}', [AccountDeletionController::class, 'confirm'])->name('.confirm');
        Route::post('{user}', [AccountDeletionController::class, 'destroy'])->name('.destroy');
    });
});

// Les signalements, pour l'éditeur : seulement par un lien signé (App\Support\ReportDesk).
Route::middleware('signed')->prefix('moderation')->name('moderation.')->group(function () {
    Route::get('/', [ReportDeskController::class, 'index'])->name('index');
    Route::get('{report}', [ReportDeskController::class, 'show'])->name('show');
    Route::post('{report}', [ReportDeskController::class, 'decide'])->name('decide');
    Route::post('{report}/reouvrir', [ReportDeskController::class, 'reinstate'])->name('reinstate');
});
