<?php

use App\Http\Controllers\SharePageController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

// Le lien d'une invitation, avec son aperçu pour les messageries (les autres pages de l'app web sont statiques).
Route::middleware('throttle:invitations')->name('share.')->group(function () {
    Route::get('c/{link}', [SharePageController::class, 'show'])->name('show');
    Route::get('c/{party:link}/apercu.png', [SharePageController::class, 'image'])->name('image');
});

// Politique de confidentialité : lien public demandé par l'App Store et Google Play, ouvert aussi depuis l'app.
Route::view('confidentialite', 'confidentialite')->name('privacy');
