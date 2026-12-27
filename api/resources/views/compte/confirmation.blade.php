<x-page title="Supprimer mon compte" private>
    <h1>{{ $user->name }}, on supprime ton compte ?</h1>
    <p>Compte : <strong>{{ $user->email }}</strong></p>
    <div class="card rose"><p><strong>C'est définitif.</strong> On ne pourra rien récupérer.</p></div>
    <form method="post" action="{{ $action }}">
        @csrf
        <button class="danger">Supprimer mon compte</button>
    </form>
    <p class="muted">Tu as changé d'avis ? Ferme cette page, rien ne change.</p>

    @include('compte.efface')
</x-page>
