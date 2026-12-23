<!doctype html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="municipal-logout" content="{{ route('logout') }}">
    <meta name="description" content="Guía de turismo de Fray Mamerto Esquiú. Lugares, mapa, agenda, recorridos y audioguías.">
    <meta name="theme-color" content="#0284c7">
    <title>Visitá Fray | Guía de Turismo</title>
    <link rel="icon" href="{{ asset('turismo-assets/icon.svg') }}">
    <link rel="manifest" href="{{ asset('turismo-assets/manifest.json') }}">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin="">
    @foreach ($bundle['css'] ?? [] as $stylesheet)
        <link rel="stylesheet" href="{{ asset('turismo-assets/'.$stylesheet) }}">
    @endforeach
    <script type="module" src="{{ asset('turismo-assets/'.$bundle['file']) }}"></script>
</head>
<body class="bg-amber-50/40 text-stone-800 antialiased font-sans">
    <div id="root"></div>
    <noscript>Activá JavaScript para abrir la guía de turismo.</noscript>
</body>
</html>
