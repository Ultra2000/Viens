<title>{{ $title }}</title>
<meta name="description" content="{{ $description }}">
<meta name="robots" content="noindex">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{{ config('app.name') }}">
<meta property="og:locale" content="fr_FR">
<meta property="og:title" content="{{ $title }}">
<meta property="og:description" content="{{ $description }}">
@if ($url)
<meta property="og:url" content="{{ $url }}">
@endif
@if ($image)
<meta property="og:image" content="{{ $image }}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="{{ \App\Support\SharePoster::WIDTH }}">
<meta property="og:image:height" content="{{ \App\Support\SharePoster::HEIGHT }}">
<meta name="twitter:card" content="summary_large_image">
@endif
