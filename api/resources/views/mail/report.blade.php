<x-mail::message>
# {{ $report->subject === 'photo' ? 'Une photo a été signalée' : 'Un message a été signalé' }}

- Raison : {{ $report->reason->label() }}
- Auteur : {{ $report->author_name }}{{ $report->by_host ? ' (organise la soirée)' : '' }}
- Soirée : {{ $report->party_id }}
- Identifiant : {{ $report->subject }} {{ $report->subject_id }}

@if ($report->excerpt !== null)
<x-mail::panel>
{{ $report->excerpt }}
</x-mail::panel>
@endif
@if ($photoUrl)
<x-mail::button :url="$photoUrl">
Voir la photo
</x-mail::button>

Ce lien expire au plus tard dans 24 heures.
@endif

{{ $report->by_host ? 'L’organisateur est l’auteur : il n’a pas été prévenu.' : 'L’organisateur a été prévenu et peut retirer ce contenu.' }}
</x-mail::message>
