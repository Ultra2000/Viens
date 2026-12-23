<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
{!! $preview !!}
{{-- La suite de l'adresse (clé des complices) est gardée. --}}
<script>location.replace(@json($url) + location.search);</script>
</head>
<body>
<p><a href="{{ $url }}">Ouvrir l’invitation</a></p>
</body>
</html>
