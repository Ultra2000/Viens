<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Application Name
    |--------------------------------------------------------------------------
    |
    | This value is the name of your application, which will be used when the
    | framework needs to place the application's name in a notification or
    | other UI elements where an application name needs to be displayed.
    |
    */

    'name' => env('APP_NAME', 'Laravel'),

    /*
    | Mentions de la politique de confidentialité (/confidentialite) : qui édite l'app,
    | et l'adresse où écrire pour ses données. Vides, la page le signale en rouge.
    */
    'legal' => [
        'editor' => env('LEGAL_EDITOR'),
        'contact' => env('PRIVACY_CONTACT'),
    ],

    /*
    |--------------------------------------------------------------------------
    | Application Environment
    |--------------------------------------------------------------------------
    |
    | This value determines the "environment" your application is currently
    | running in. This may determine how you prefer to configure various
    | services the application utilizes. Set this in your ".env" file.
    |
    */

    'env' => env('APP_ENV', 'production'),

    /*
    |--------------------------------------------------------------------------
    | Application Debug Mode
    |--------------------------------------------------------------------------
    |
    | When your application is in debug mode, detailed error messages with
    | stack traces will be shown on every error that occurs within your
    | application. If disabled, a simple generic error page is shown.
    |
    */

    'debug' => (bool) env('APP_DEBUG', false),

    /*
    |--------------------------------------------------------------------------
    | Application URL
    |--------------------------------------------------------------------------
    |
    | This URL is used by the console to properly generate URLs when using
    | the Artisan command line tool. You should set this to the root of
    | the application so that it's available within Artisan commands.
    |
    */

    'url' => env('APP_URL', 'http://localhost'),

    /*
    |--------------------------------------------------------------------------
    | App mobile et liens d'invitation
    |--------------------------------------------------------------------------
    |
    | frontend_url : adresse de l'app (web) où mènent les liens magiques.
    | share_url : préfixe des liens d'invitation partagés (suivi du code).
| draw_share_url : idem pour les liens de groupe des tirages de cadeaux.
    | wishlist_share_url : idem pour les listes d'envies.
    |
    */

    'frontend_url' => env('FRONTEND_URL', 'http://localhost:8081'),

    // Dossier des pages de l'app web exportée. Le paquet de mise en ligne les range dans « web » (scripts/paquet.mjs).
    'web_export_path' => env('WEB_EXPORT_PATH') ?: (is_dir(base_path('web')) ? base_path('web') : null),

    'share_url' => env('SHARE_URL', 'https://kichill.com/c/'),

    // Préfixe des liens de groupe des tirages de cadeaux.
    'draw_share_url' => env('DRAW_SHARE_URL', 'https://kichill.com/t/'),

    // Préfixe des liens des listes d'envies.
    'wishlist_share_url' => env('WISHLIST_SHARE_URL', 'https://kichill.com/l/'),

    // Préfixe des liens des cadeaux communs sans soirée.
    'pot_share_url' => env('POT_SHARE_URL', 'https://kichill.com/k/'),

    // L'app installée, pour que les liens ci-dessus s'ouvrent dedans. Le même identifiant que dans app.json.
    'native' => [
        'id' => 'com.kichill.app',
        'apple_team_id' => env('APPLE_TEAM_ID'),
        // Empreintes SHA-256 des certificats Android (EAS et Google Play), séparées par des virgules.
        'android_certificates' => array_values(array_filter(array_map('trim', explode(',', (string) env('ANDROID_CERT_SHA256', ''))))),
    ],

    /*
    |--------------------------------------------------------------------------
    | Application Timezone
    |--------------------------------------------------------------------------
    |
    | Here you may specify the default timezone for your application, which
    | will be used by the PHP date and date-time functions. The timezone
    | is set to "UTC" by default as it is suitable for most use cases.
    |
    */

    'timezone' => 'UTC',

    /*
    |--------------------------------------------------------------------------
    | Application Locale Configuration
    |--------------------------------------------------------------------------
    |
    | The application locale determines the default locale that will be used
    | by Laravel's translation / localization methods. This option can be
    | set to any locale for which you plan to have translation strings.
    |
    */

    'locale' => env('APP_LOCALE', 'en'),

    'fallback_locale' => env('APP_FALLBACK_LOCALE', 'en'),

    'faker_locale' => env('APP_FAKER_LOCALE', 'en_US'),

    /*
    |--------------------------------------------------------------------------
    | Encryption Key
    |--------------------------------------------------------------------------
    |
    | This key is utilized by Laravel's encryption services and should be set
    | to a random, 32 character string to ensure that all encrypted values
    | are secure. You should do this prior to deploying the application.
    |
    */

    'cipher' => 'AES-256-CBC',

    'key' => env('APP_KEY'),

    'previous_keys' => [
        ...array_filter(
            explode(',', (string) env('APP_PREVIOUS_KEYS', ''))
        ),
    ],

    /*
    |--------------------------------------------------------------------------
    | Maintenance Mode Driver
    |--------------------------------------------------------------------------
    |
    | These configuration options determine the driver used to determine and
    | manage Laravel's "maintenance mode" status. The "cache" driver will
    | allow maintenance mode to be controlled across multiple machines.
    |
    | Supported drivers: "file", "cache", "array"
    |
    */

    'maintenance' => [
        'driver' => env('APP_MAINTENANCE_DRIVER', 'file'),
        'store' => env('APP_MAINTENANCE_STORE', 'database'),
    ],

];
