<x-mail::message>
# Supprimer ton compte

Tu as demandé à supprimer ton compte {{ config('app.name') }}. Ouvre ce lien pour voir ce qui sera effacé et confirmer :

<x-mail::button :url="$url">
Continuer
</x-mail::button>

Il est valable {{ $minutes }} minutes. Rien n'est effacé tant que tu n'as pas confirmé.

**Tu n'as rien demandé ?** Ignore ce message, ton compte ne change pas.

{{ config('app.name') }}
</x-mail::message>
