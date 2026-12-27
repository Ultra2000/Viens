<?php

use App\Http\Controllers\AppLinksController;
use App\Http\Controllers\SharePageController;
use App\Http\Controllers\WebAppController;
use Illuminate\Support\Facades\Route;

/*
 * Les pages lues par tout le monde, sans session : ni cookie déposé, ni ligne écrite en base à chaque visite.
 * Celles qui ont un formulaire sont dans web.php.
 */

// Le lien d'une invitation, avec son aperçu pour les messageries.
Route::middleware('throttle:share')->name('share.')->group(function () {
    Route::get('c/{link}', [SharePageController::class, 'show'])->name('show');
    // jpg quand l'affiche a une photo, png sinon.
    Route::get('c/{party:link}/apercu.{format}', [SharePageController::class, 'image'])->whereIn('format', ['png', 'jpg'])->name('image');
});

// Lus par iOS et Android : l'app installée ouvre les liens partagés.
Route::get('.well-known/apple-app-site-association', [AppLinksController::class, 'apple']);
Route::get('.well-known/assetlinks.json', [AppLinksController::class, 'android']);

// Politique de confidentialité et conditions : liens publics demandés par l'App Store et Google Play, ouverts aussi depuis l'app.
Route::view('confidentialite', 'confidentialite')->name('privacy');
Route::view('conditions', 'conditions')->name('terms');

// Tout le reste : les écrans de l'app web.
Route::fallback(WebAppController::class);
