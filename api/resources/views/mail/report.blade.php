<x-mail::message>
# {{ $report->describe() }} {{ $report->subject === 'message' ? 'a été signalé' : 'a été signalée' }}

- Raison : {{ $report->reason->label() }}
- Auteur : {{ $report->author_name }}{{ $report->by_host ? ' (organise la soirée)' : '' }}

@if ($report->excerpt !== null)
<x-mail::panel>
{{ $report->excerpt }}
</x-mail::panel>
@endif

<x-mail::button :url="$url">
Traiter le signalement
</x-mail::button>

{{ $report->by_host ? 'L’organisateur est l’auteur : il n’a pas été prévenu.' : 'L’organisateur a été prévenu et peut aussi retirer ce contenu.' }}

**Ne transfère pas cet e-mail** : le bouton permet de retirer le contenu et d'exclure son auteur.
</x-mail::message>
