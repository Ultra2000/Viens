<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Foundation\Console\ServeCommand;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // « php artisan serve » ne transmet pas le dossier temporaire au serveur PHP :
        // sous Windows, les photos envoyées n'ont alors nulle part où atterrir.
        ServeCommand::$passthroughVariables = [...ServeCommand::$passthroughVariables, 'TEMP', 'TMP', 'TMPDIR'];
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        JsonResource::withoutWrapping();

        RateLimiter::for('auth', fn (Request $request): Limit => Limit::perMinute(10)->by($request->ip()));

        RateLimiter::for('invitations', fn (Request $request): Limit => Limit::perMinute(60)->by($request->ip()));
        RateLimiter::for('chat', fn (Request $request): Limit => Limit::perMinute(120)->by($request->ip()));
        RateLimiter::for('photos', fn (Request $request): Limit => Limit::perMinute(200)->by($request->ip()));
    }
}
