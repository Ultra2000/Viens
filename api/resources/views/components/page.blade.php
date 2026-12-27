@props(['title', 'private' => false])
{{-- Une page publique servie par l'API : confidentialité, conditions, suppression de compte, signalements. --}}
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
@if ($private)
<meta name="robots" content="noindex">
<meta name="referrer" content="no-referrer">
@endif
<title>{{ $title }} · {{ config('app.name') }}</title>
<style>
    :root { color-scheme: light; }
    body { margin: 0; background: #F6F3FF; color: #17132A; font: 16px/1.6 system-ui, -apple-system, "Segoe UI", sans-serif; }
    main { max-width: 680px; margin: 0 auto; padding: 32px 20px 64px; }
    .brand { font-weight: 800; font-size: 22px; letter-spacing: -0.5px; }
    h1 { font-size: 32px; line-height: 1.15; margin: 24px 0 8px; letter-spacing: -0.5px; }
    h2 { font-size: 20px; margin: 36px 0 8px; }
    .lead { font-size: 18px; }
    .muted { color: #5B5670; font-size: 14px; }
    .card { background: #fff; border: 2px solid #17132A; border-radius: 18px; padding: 4px 18px; margin: 16px 0; }
    .card.lime { background: #D4F25A; }
    .card.rose { background: #FFE1EA; }
    ul { padding-left: 20px; }
    li { margin: 4px 0; }
    .todo { background: #FFE1EA; border: 2px dashed #B3261E; border-radius: 8px; padding: 0 6px; color: #B3261E; font-weight: 700; }
    a { color: #5B3FD9; }
    form { margin: 12px 0; }
    label { display: block; font-weight: 700; margin-bottom: 6px; }
    input[type=email] { box-sizing: border-box; width: 100%; font: inherit; padding: 12px 14px; border: 2px solid #17132A; border-radius: 14px; background: #fff; }
    button { box-sizing: border-box; width: 100%; font: inherit; font-weight: 700; min-height: 48px; padding: 10px 18px; border: 2px solid #17132A; border-radius: 14px; background: #17132A; color: #fff; cursor: pointer; }
    button.plain { background: #fff; color: #17132A; }
    button.danger { background: #fff; color: #B3261E; border-color: #B3261E; }
    input + button { margin-top: 12px; }
    .error { color: #B3261E; font-weight: 700; }
    .quote { white-space: pre-wrap; overflow-wrap: anywhere; font-size: 18px; }
    img.content { display: block; max-width: 100%; max-height: 70vh; margin: 14px auto; border-radius: 10px; }
</style>
</head>
<body>
<main>
    <div class="brand">{{ config('app.name') }}</div>

{{ $slot }}
</main>
</body>
</html>
