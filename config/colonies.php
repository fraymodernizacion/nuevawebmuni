<?php

return [
    'domain' => env('COLONIES_DOMAIN', 'talleres.fraymunicipalidad.gob.ar'),
    'connection' => env('COLONIES_DB_CONNECTION', env('COLONIES_DATABASE_URL') ? 'colonies_pgsql' : (env('APP_ENV', 'production') === 'production' ? 'pgsql' : null)),
    'require_citizen_identity' => ! in_array(env('APP_ENV', 'production'), ['local', 'testing'], true)
        || env('COLONIES_REQUIRE_CITIZEN_IDENTITY', true),
    'year' => 2027,
    'previous_year' => 2026,
    'timezone' => 'America/Argentina/Catamarca',
    'locations' => [
        'EVITA' => 'Polideportivo Evita',
        'CAMPO' => 'Club de Campo Municipal',
    ],
    'localities' => [
        'Collagasta', 'La Carrera', 'La Falda', 'La Tercena', 'Piedra Blanca',
        'Pomancillo Este', 'Pomancillo Oeste', 'San Antonio', 'Sierra Brava', 'Villa Las Pirquitas',
    ],
    'age_min' => 6,
    'age_max' => 11,
];
