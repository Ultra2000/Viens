<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

// Politique de confidentialité : lien public demandé par l'App Store et Google Play, ouvert aussi depuis l'app.
Route::view('confidentialite', 'confidentialite')->name('privacy');
