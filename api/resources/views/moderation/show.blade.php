@php
    use App\Models\Report;
    use App\Support\ReportDesk;

    $isParty = $report->subject === Report::PARTY;
    $action = \Illuminate\Support\Facades\URL::temporarySignedRoute('moderation.decide', now()->addDay(), $report);
    $canExclude = $report->author_user_id || $report->author_guest_id;
@endphp
<x-page title="Signalement n° {{ $report->id }}" private>
    <p><a href="{{ ReportDesk::listLink() }}">Tous les signalements</a></p>
    <h1>{{ $report->describe() }}</h1>
    <p>
        Raison : <strong>{{ $report->reason->label() }}</strong><br>
        Signalé {{ $times > 1 ? "{$times} fois" : 'une fois' }}, le {{ $report->created_at->locale('fr')->isoFormat('D MMMM YYYY') }}<br>
        Soirée : {{ $report->party ? "{$report->party->title}, organisée par {$report->party->host->name}" : 'supprimée' }}
    </p>

    <div class="card">
        @if ($report->excerpt !== null)<p class="quote">{{ $report->excerpt }}</p>@endif
        @if ($content instanceof \App\Models\PartyPhoto)
            <img class="content" src="{{ $content->url() }}" alt="La photo signalée">
        @elseif ($content instanceof \App\Models\Party && $content->cover())
            <img class="content" src="{{ $content->cover()['url'] }}" alt="La photo de l'affiche">
        @endif
        @if (! $content)<p class="muted">Ce contenu n'est plus en ligne.</p>@endif
    </div>

    @if ($report->handled_at)
        <div class="card lime"><p><strong>Traité :</strong> {{ $report->decisionLabel() }}.</p></div>
        @if ($report->authorUser?->isSuspended())
            <form method="post" action="{{ \Illuminate\Support\Facades\URL::temporarySignedRoute('moderation.reinstate', now()->addDay(), $report) }}">
                @csrf
                <button class="plain">Rouvrir le compte de {{ $report->author_name }}</button>
            </form>
        @endif
    @else
        <form method="post" action="{{ $action }}">
            @csrf
            <input type="hidden" name="decision" value="{{ ReportDesk::KEPT }}">
            <button class="plain">Rien à redire, laisser en ligne</button>
        </form>
        @if ($content)
            <form method="post" action="{{ $action }}" onsubmit="return confirm('Retirer pour de bon ?')">
                @csrf
                <input type="hidden" name="decision" value="{{ ReportDesk::REMOVED }}">
                <button class="danger">{{ $isParty ? 'Supprimer la soirée' : 'Retirer ce contenu' }}</button>
            </form>
        @endif
        @if ($canExclude)
            <form method="post" action="{{ $action }}" onsubmit="return confirm('Exclure cette personne ?')">
                @csrf
                <input type="hidden" name="decision" value="{{ ReportDesk::EXCLUDED }}">
                <button class="danger">{{ $isParty ? '' : 'Retirer et ' }}{{ $isParty ? 'Exclure' : 'exclure' }} {{ $report->author_name }}</button>
            </form>
        @endif
        <p class="muted">
            @if ($isParty)
                Supprimer efface la soirée et prévient les invités. Exclure ferme le compte de {{ $report->author_name }} : plus rien de ce que cette personne a créé ne s'ouvre, et tu peux revenir en arrière.
            @elseif ($report->author_user_id)
                Exclure ferme le compte de {{ $report->author_name }}{{ $report->by_host ? ' : plus rien de ce que cette personne a créé ne s\'ouvre' : ' et efface ses messages et photos de cette soirée' }}. Tu peux rouvrir le compte ensuite.
            @elseif ($canExclude)
                {{ $report->author_name }} n'a pas de compte : exclure ferme seulement cette soirée à son appareil, et y efface ses messages et photos.
            @else
                L'auteur n'a ni compte ni réponse : on ne peut que retirer le contenu.
            @endif
        </p>
    @endif
</x-page>
