<?php

use App\Http\Controllers\AccountDeletionController;
use App\Http\Controllers\AppLinksController;
use App\Http\Controllers\ReportDeskController;
use App\Http\Controllers\SharePageController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

// Le lien d'une invitation, avec son aperçu pour les messageries (les autres pages de l'app web sont statiques).
Route::middleware('throttle:share')->name('share.')->group(function () {
    Route::get('c/{link}', [SharePageController::class, 'show'])->name('show');
    // jpg quand l'affiche a une photo, png sinon.
    Route::get('c/{party:link}/apercu.{format}', [SharePageController::class, 'image'])->whereIn('format', ['png', 'jpg'])->name('image');
});

// Lus par iOS et Android : l'app installée ouvre les liens partagés.
Route::get('.well-known/apple-app-site-association', [AppLinksController::class, 'apple']);
Route::get('.well-known/assetlinks.json', [AppLinksController::class, 'android']);

// Politique de confidentialité : lien public demandé par l'App Store et Google Play, ouvert aussi depuis l'app.
Route::view('confidentialite', 'confidentialite')->name('privacy');
Route::view('conditions', 'conditions')->name('terms');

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
