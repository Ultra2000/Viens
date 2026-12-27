<x-page title="Signalements" private>
    <h1>Signalements</h1>
    <h2>À traiter · {{ $pending->count() }}</h2>
    @forelse ($pending as $report)
        <div class="card"><p>
            <a href="{{ \App\Support\ReportDesk::link($report) }}"><strong>{{ $report->describe() }}</strong></a><br>
            {{ $report->reason->label() }} · <span class="muted">{{ $report->created_at->locale('fr')->diffForHumans() }}</span>
        </p></div>
    @empty
        <p>Rien à traiter.</p>
    @endforelse

    @if ($handled->isNotEmpty())
        <h2>Derniers traités</h2>
        <ul>
            @foreach ($handled as $report)
                <li><a href="{{ \App\Support\ReportDesk::link($report) }}">{{ $report->describe() }}</a> · {{ $report->decisionLabel() }}</li>
            @endforeach
        </ul>
    @endif
</x-page>
