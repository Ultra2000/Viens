<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Foundation\Console\ServeCommand;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;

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

        // Un e-mail de connexion part vers une adresse que personne n'a encore confirmée : peu par adresse.
        RateLimiter::for('login-mail', function (Request $request): Limit {
            $email = $request->input('email');

            return Limit::perHour(5)
                ->by('login-mail:'.Str::lower(is_string($email) ? trim($email) : ''))
                ->response(fn () => self::tooMany('On a déjà envoyé plusieurs e-mails à cette adresse. Regarde tes messages (et les indésirables), ou réessaie dans une heure.'));
        });

        // « Envoyer un message à tous » part par e-mail et notification.
        RateLimiter::for('host-messages', fn (Request $request): Limit => Limit::perHour(20)
            ->by('host-messages:'.$request->user()->id)
            ->response(fn () => self::tooMany('Tu as envoyé beaucoup de messages. Réessaie dans une heure, ou écris dans la discussion.')));

        // Chaque signalement écrit à l'organisateur et à l'éditeur de l'app.
        RateLimiter::for('reports', fn (Request $request): Limit => Limit::perHour(30)
            ->by('reports:'.$request->ip())
            ->response(fn () => self::tooMany('Tu as déjà fait beaucoup de signalements. Réessaie dans une heure.')));

        RateLimiter::for('invitations', fn (Request $request): array => self::perPerson($request, 'invitations', person: 60, network: 600));
        // La discussion ouverte se recharge toutes les 4 s, soit 15 fois par minute et par personne.
        RateLimiter::for('chat', fn (Request $request): array => self::perPerson($request, 'chat', person: 60, network: 1500));
        RateLimiter::for('photos', fn (Request $request): Limit => Limit::perMinute(200)->by($request->ip()));
        // L'aperçu d'un lien est une image fabriquée à la demande.
        RateLimiter::for('share', fn (Request $request): Limit => Limit::perMinute(60)->by($request->ip()));
    }

    /** Écritures par minute depuis un même réseau. */
    private const NETWORK_WRITES = 120;

    /**
     * Une limite par personne (son jeton), et une bien plus large par réseau : pendant une soirée,
     * tout le monde partage le Wi-Fi, donc la même adresse IP. Les écritures restent plus limitées.
     *
     * @return list<Limit>
     */
    private static function perPerson(Request $request, string $name, int $person, int $network): array
    {
        $limits = [Limit::perMinute($network)->by("{$name}:network:{$request->ip()}")];

        if (! $request->isMethodSafe()) {
            $limits[] = Limit::perMinute(self::NETWORK_WRITES)->by("{$name}:writes:{$request->ip()}");
        }

        $token = $request->bearerToken();
        foreach (['X-Guest-Token', 'X-Gift-Token', 'X-Wish-Token', 'X-Pot-Token'] as $header) {
            $token = $request->header($header) ?: $token;
        }

        if ($token) {
            $limits[] = Limit::perMinute($person)->by("{$name}:person:".hash('sha256', $token));
        }

        return $limits;
    }

    private static function tooMany(string $message): JsonResponse
    {
        return response()->json(['message' => $message], Response::HTTP_TOO_MANY_REQUESTS);
    }
}
