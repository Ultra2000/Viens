{{-- L'éditeur et son adresse de contact, à renseigner en ligne (LEGAL_EDITOR, PRIVACY_CONTACT). --}}
@props(['part'])
@php
    $value = config($part === 'name' ? 'app.legal.editor' : 'app.legal.contact');
@endphp
@if (! $value)<span class="todo">{!! $part === 'name' ? '[nom de l\'éditeur à compléter]' : '[adresse de contact à compléter]' !!}</span>@elseif ($part === 'name')<strong>{{ $value }}</strong>@else<a href="mailto:{{ $value }}">{{ $value }}</a>@endif
