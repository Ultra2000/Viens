<x-mail::message>
# Soirée annulée

{{ $hostName }} a annulé « {{ $title }} »{{ $when ? ", prévue {$when}" : '' }}.

Le lien d'invitation ne marche plus, et ta réponse a été effacée.{{ $hostName === config('app.name') ? ' Elle ne respectait pas nos conditions d’utilisation.' : " Pour en savoir plus, écris directement à {$hostName}." }}

{{ config('app.name') }}

<small>Tu reçois cet e-mail parce que tu l'as laissé en répondant à l'invitation. C'est le dernier pour cette soirée.</small>
</x-mail::message>
