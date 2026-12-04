<x-mail::message>
# {{ $headline }}

@foreach ($lines as $line)
{{ $line }}

@endforeach
<x-mail::button :url="$url">
Voir l'invitation
</x-mail::button>

À très vite,<br>
{{ $party->host->name }}, avec {{ config('app.name') }}

<small>Tu reçois cet e-mail parce que tu l'as laissé en répondant à l'invitation. Jamais de pub.
[Ne plus recevoir les infos de cette soirée]({{ $unsubscribeUrl }})</small>
</x-mail::message>
