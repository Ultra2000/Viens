@php($app = config('app.name'))
<x-page title="Supprimer mon compte">
    <h1>Supprimer mon compte {{ $app }}</h1>

    @if (session('deleted'))
        <div class="card lime"><p class="lead"><strong>C'est fait.</strong> Ton compte et ce que tu avais créé sont effacés.</p></div>
    @elseif (session('sent'))
        <div class="card lime">
            <p class="lead"><strong>Regarde tes e-mails.</strong></p>
            <p>Si un compte existe avec l'adresse {{ session('sent') }}, on vient d'y envoyer un lien pour confirmer. Il est valable {{ \App\Http\Controllers\AccountDeletionController::LINK_MINUTES }} minutes.</p>
        </div>
    @else
        <p>Pas besoin de l'appli : donne l'e-mail de ton compte, on t'envoie un lien pour confirmer.</p>
        <form method="post" action="{{ route('account.deletion.send') }}">
            @csrf
            <label for="email">Ton e-mail</label>
            <input id="email" name="email" type="email" autocomplete="email" required maxlength="255" value="{{ old('email') }}">
            @error('email')<p class="error" role="alert">{{ $message }}</p>@enderror
            <button>Recevoir le lien</button>
        </form>
    @endif

    <h2>Ton compte n'a pas d'e-mail ?</h2>
    <p>Il est lié à ton téléphone. Dans l'appli, ouvre l'onglet Moi, puis « Supprimer mon compte ». Si tu n'as plus l'appli ou le téléphone, écris-nous : <x-editor part="contact" />.</p>

    @include('compte.efface')
</x-page>
