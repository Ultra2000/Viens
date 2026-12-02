<x-mail::message>
# Salut !

Clique sur le bouton pour te connecter à {{ config('app.name') }} et retrouver tes soirées.

<x-mail::button :url="$url">
Me connecter
</x-mail::button>

Le lien marche pendant {{ $minutes }} minutes, une seule fois.
Si tu n'as rien demandé, ignore ce message.

À très vite,<br>
{{ config('app.name') }}
</x-mail::message>
