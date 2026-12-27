<x-mail::message>
# Salut !

Pour te connecter à {{ config('app.name') }}, tape ce code là où tu l'as demandé :

<x-mail::panel>
<span style="font-size: 28px; font-weight: 700; letter-spacing: 3px;">{{ $spacedCode }}</span>
</x-mail::panel>

@if ($url)
Tu es sur un navigateur ? Tu peux aussi te connecter directement :

<x-mail::button :url="$url">
Me connecter
</x-mail::button>
@endif

C'est valable {{ $minutes }} minutes, une seule fois.

**Ne donne ce code à personne.** Si tu n'as rien demandé, ignore ce message : personne ne peut se connecter sans lui.

À très vite,<br>
{{ config('app.name') }}
</x-mail::message>
