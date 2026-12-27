<?php

use App\Http\Controllers\Api\V1\ActivityController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\ChatController;
use App\Http\Controllers\Api\V1\GiftDrawController;
use App\Http\Controllers\Api\V1\GiftExchangeController;
use App\Http\Controllers\Api\V1\GuestAccountController;
use App\Http\Controllers\Api\V1\InvitationController;
use App\Http\Controllers\Api\V1\MeController;
use App\Http\Controllers\Api\V1\ModerationController;
use App\Http\Controllers\Api\V1\PartyBringController;
use App\Http\Controllers\Api\V1\PartyCodeController;
use App\Http\Controllers\Api\V1\PartyController;
use App\Http\Controllers\Api\V1\PartyCoverController;
use App\Http\Controllers\Api\V1\PartyGiftController;
use App\Http\Controllers\Api\V1\PartyGuestController;
use App\Http\Controllers\Api\V1\PartyMessageController;
use App\Http\Controllers\Api\V1\PartyPhotoController;
use App\Http\Controllers\Api\V1\PotController;
use App\Http\Controllers\Api\V1\PotLinkController;
use App\Http\Controllers\Api\V1\PushTokenController;
use App\Http\Controllers\Api\V1\ReminderController;
use App\Http\Controllers\Api\V1\SouvenirController;
use App\Http\Controllers\Api\V1\WishItemController;
use App\Http\Controllers\Api\V1\WishlistController;
use App\Http\Controllers\Api\V1\WishlistLinkController;
use App\Http\Middleware\EnsureNotBlocked;
use App\Http\Middleware\RequireTerms;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->name('v1.')->group(function () {
    Route::middleware('throttle:auth')->prefix('auth')->name('auth.')->group(function () {
        Route::post('device', [AuthController::class, 'device'])->name('device');
        Route::post('magic-link', [AuthController::class, 'sendMagicLink'])->middleware('throttle:login-mail')->name('magic-link.send');
        Route::post('magic-link/verify', [AuthController::class, 'verifyMagicLink'])->name('magic-link.verify');
        Route::post('magic-link/code', [AuthController::class, 'verifyCode'])->name('magic-link.code');
    });

    // « Tu as un code de soirée ? » : limite stricte sur les échecs (App\Support\CodeAttempts).
    Route::post('party-codes', [PartyCodeController::class, 'resolve'])->name('party-codes.resolve');

    Route::middleware(['throttle:invitations', EnsureNotBlocked::class])->prefix('invitations/{party:link}')->name('invitations.')->group(function () {
        Route::get('/', [InvitationController::class, 'show'])->name('show');
        Route::get('calendar.ics', [InvitationController::class, 'calendar'])->name('calendar');
        Route::post('response', [InvitationController::class, 'respond'])->name('respond');
        Route::post('votes', [InvitationController::class, 'vote'])->name('vote');
        Route::post('gift', [InvitationController::class, 'gift'])->name('gift');
        // L'invité ouvre l'app : sa réponse rejoint un compte, pour les notifications et « Mes soirées ».
        Route::post('account', [GuestAccountController::class, 'store'])->name('account');
        // Signaler un message, une photo ou la soirée ; masquer quelqu'un, pour soi.
        Route::post('reports', [ModerationController::class, 'report'])->middleware('throttle:reports')->name('reports.store');
        Route::post('mutes', [ModerationController::class, 'mute'])->name('mutes.store');
        Route::delete('mutes/{mute}', [ModerationController::class, 'unmute'])->withoutScopedBindings()->name('mutes.destroy');
        // Lien en bas des e-mails : l'invité ne reçoit plus les infos de la soirée.
        Route::get('guests/{guest}/unsubscribe', [InvitationController::class, 'unsubscribe'])
            ->middleware('signed')->scopeBindings()->name('unsubscribe');
    });

    // 20 · La discussion, avec le lien : l'app la recharge régulièrement quand elle est ouverte.
    Route::middleware(['throttle:chat', EnsureNotBlocked::class])->prefix('invitations/{party:link}/chat')->name('invitations.chat.')->scopeBindings()->group(function () {
        Route::get('/', [ChatController::class, 'index'])->name('index');
        Route::post('/', [ChatController::class, 'store'])->middleware(RequireTerms::class)->name('store');
        Route::post('{chatMessage}/vote', [ChatController::class, 'vote'])->name('vote');
        Route::post('{chatMessage}/pin', [ChatController::class, 'pin'])->name('pin');
        Route::delete('{chatMessage}', [ChatController::class, 'destroy'])->name('destroy');
    });

    // Photos de la soirée, avec le lien : limite plus large (envoi en rafale).
    Route::middleware(['throttle:photos', EnsureNotBlocked::class])->prefix('invitations/{party:link}/photos')->name('invitations.photos.')->group(function () {
        Route::get('/', [PartyPhotoController::class, 'index'])->name('index');
        Route::post('/', [PartyPhotoController::class, 'store'])->middleware(RequireTerms::class)->name('store');
        Route::delete('{photo}', [PartyPhotoController::class, 'destroy'])->scopeBindings()->name('destroy');
    });
    // Fichiers des photos : seulement par un lien signé qui expire (donné avec la galerie de la soirée).
    Route::middleware('signed')->group(function () {
        Route::get('photos/{photo}', [PartyPhotoController::class, 'file'])->name('photos.show');
        Route::get('photos/{photo}/thumb', [PartyPhotoController::class, 'thumb'])->name('photos.thumb');
        Route::get('affiches/{party}', [PartyCoverController::class, 'file'])->name('parties.cover.show');
    });

    Route::middleware(['throttle:invitations', EnsureNotBlocked::class])->prefix('tirages/{giftExchange:code}')->name('draws.')->group(function () {
        Route::get('/', [GiftDrawController::class, 'show'])->name('show');
        Route::post('claim', [GiftDrawController::class, 'claim'])->name('claim');
        Route::post('reveal', [GiftDrawController::class, 'reveal'])->name('reveal');
        Route::post('wishes', [GiftDrawController::class, 'wishes'])->name('wishes');
    });

    // Le lien d'une liste d'envies : chaque ami réserve le cadeau qu'il offre.
    Route::middleware(['throttle:invitations', EnsureNotBlocked::class])->prefix('listes/{wishlist:code}')->name('wishlists.link.')->scopeBindings()->group(function () {
        Route::get('/', [WishlistLinkController::class, 'show'])->name('show');
        Route::post('items/{item}/reserve', [WishlistLinkController::class, 'reserve'])->name('reserve');
        Route::delete('items/{item}/reserve', [WishlistLinkController::class, 'release'])->name('release');
    });

    // Le lien d'un cadeau commun sans soirée : chacun vote et dit combien il met.
    Route::middleware(['throttle:invitations', EnsureNotBlocked::class])->prefix('cagnottes/{pot:code}')->name('pots.link.')->group(function () {
        Route::get('/', [PotLinkController::class, 'show'])->name('show');
        Route::post('me', [PotLinkController::class, 'contribute'])->name('contribute');
    });

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('auth/logout', [AuthController::class, 'logout'])->name('auth.logout');
        Route::get('me', [MeController::class, 'show'])->name('me.show');
        Route::patch('me', [MeController::class, 'update'])->name('me.update');
        Route::delete('me', [MeController::class, 'destroy'])->name('me.destroy');
        Route::get('me/activity', [ActivityController::class, 'index'])->name('me.activity');
        Route::get('me/souvenirs', [SouvenirController::class, 'index'])->name('me.souvenirs');
        Route::post('me/activity/read', [ActivityController::class, 'read'])->name('me.activity.read');
        Route::post('me/push-tokens', [PushTokenController::class, 'store'])->name('me.push-tokens.store');
        Route::delete('me/push-tokens', [PushTokenController::class, 'destroy'])->name('me.push-tokens.destroy');
        Route::apiResource('parties', PartyController::class);
        Route::post('parties/{party}/items', [PartyBringController::class, 'store'])->name('parties.items.store');
        Route::patch('parties/{party}/items/{item}', [PartyBringController::class, 'update'])
            ->scopeBindings()
            ->name('parties.items.update');
        Route::delete('parties/{party}/items/{item}', [PartyBringController::class, 'destroy'])
            ->scopeBindings()
            ->name('parties.items.destroy');
        Route::post('parties/{party}/code', [PartyCodeController::class, 'store'])->name('parties.code.store');
        Route::delete('parties/{party}/code', [PartyCodeController::class, 'destroy'])->name('parties.code.destroy');
        Route::post('parties/{party}/guests/{guest}/approval', [PartyGuestController::class, 'approve'])
            ->scopeBindings()
            ->name('parties.guests.approve');
        Route::delete('parties/{party}/guests/{guest}/approval', [PartyGuestController::class, 'revoke'])
            ->scopeBindings()
            ->name('parties.guests.revoke');
        Route::delete('parties/{party}/guests/{guest}', [PartyGuestController::class, 'destroy'])
            ->scopeBindings()
            ->name('parties.guests.destroy');
        Route::delete('parties/{party}/blocks/{block}', [PartyGuestController::class, 'unblock'])
            ->scopeBindings()
            ->name('parties.blocks.destroy');
        Route::patch('parties/{party}/gift', [PartyGiftController::class, 'update'])->name('parties.gift.update');
        Route::post('parties/{party}/gift/ideas', [PartyGiftController::class, 'storeIdea'])->name('parties.gift.ideas.store');
        Route::delete('parties/{party}/gift/ideas/{giftIdea}', [PartyGiftController::class, 'destroyIdea'])
            ->scopeBindings()
            ->name('parties.gift.ideas.destroy');
        Route::apiResource('gift-exchanges', GiftExchangeController::class)->except('update');
        Route::post('gift-exchanges/{giftExchange}/participants/{participant}/release', [GiftExchangeController::class, 'release'])
            ->whereNumber('participant')
            ->name('gift-exchanges.participants.release');
        Route::apiResource('wishlists', WishlistController::class);
        Route::post('wishlists/{wishlist}/items', [WishItemController::class, 'store'])->name('wishlists.items.store');
        Route::patch('wishlists/{wishlist}/items/{item}', [WishItemController::class, 'update'])
            ->scopeBindings()
            ->name('wishlists.items.update');
        Route::delete('wishlists/{wishlist}/items/{item}', [WishItemController::class, 'destroy'])
            ->scopeBindings()
            ->name('wishlists.items.destroy');
        Route::apiResource('pots', PotController::class);
        Route::post('pots/{pot}/ideas', [PotController::class, 'storeIdea'])->name('pots.ideas.store');
        Route::delete('pots/{pot}/ideas/{idea}', [PotController::class, 'destroyIdea'])
            ->whereNumber('idea')
            ->name('pots.ideas.destroy');
        Route::post('parties/{party}/cover', [PartyCoverController::class, 'store'])->name('parties.cover.store');
        Route::delete('parties/{party}/cover', [PartyCoverController::class, 'destroy'])->name('parties.cover.destroy');
        Route::put('parties/{party}/photos/album', [PartyPhotoController::class, 'album'])->name('parties.photos.album');
        Route::post('parties/{party}/messages', [PartyMessageController::class, 'store'])->middleware('throttle:host-messages')->name('parties.messages.store');
        Route::post('parties/{party}/reminders', [ReminderController::class, 'party'])->name('parties.reminders.store');
        Route::post('gift-exchanges/{giftExchange}/reminders', [ReminderController::class, 'draw'])->name('gift-exchanges.reminders.store');
        Route::delete('parties/{party}/messages/{message}', [PartyMessageController::class, 'destroy'])
            ->scopeBindings()
            ->name('parties.messages.destroy');
    });
});
