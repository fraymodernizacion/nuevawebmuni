<?php

use Illuminate\Support\Facades\Storage;

test('the combined import authenticates the package and rolls back school records when colonies fail', function () {
    Storage::fake('local');
    config(['colonies.connection' => null]);
    $files = [
        'escuela-2027.csv' => "alumno_dni,alumno_nombre,tutor_dni,tutor2_dni,nivel_2027,curso_2027,modalidad_2026,referencia_2026\n99100301,Nombre de prueba,99000301,,secundario,2,agro,folio-1\n",
        'colonias-inscriptos.csv' => 'invalid',
        'colonias-asistencias.csv' => 'invalid',
        'talleres-2026.xlsx' => 'invalid',
    ];
    $key = sodium_crypto_secretbox_keygen();
    $nonce = random_bytes(SODIUM_CRYPTO_SECRETBOX_NONCEBYTES);
    $disk = Storage::disk('local');
    $disk->put('test.fme', $nonce.sodium_crypto_secretbox(json_encode(array_map('base64_encode', $files), JSON_THROW_ON_ERROR), $nonce, $key));
    $args = ['archivo' => $disk->path('test.fme')];
    $this->artisan('municipio:importar-padrones', $args)
        ->expectsQuestion('Clave de importación', bin2hex(sodium_crypto_secretbox_keygen()))
        ->expectsOutputToContain('Clave incorrecta')
        ->assertFailed();
    $this->artisan('municipio:importar-padrones', $args)
        ->expectsQuestion('Clave de importación', bin2hex($key))
        ->expectsOutputToContain('Importadas: 1')
        ->expectsOutputToContain('Falló la carga en colonias:importar-2026')
        ->assertFailed();
    $this->assertDatabaseCount('enrollments', 0);
});

test('the new records option preserves pending school data', function () {
    Storage::fake('local');
    $disk = Storage::disk('local');
    $csv = "alumno_dni,alumno_nombre,tutor_dni,tutor2_dni,nivel_2027,curso_2027,modalidad_2026,referencia_2026\n99100301,Nombre de prueba,99000301,,secundario,2,agro,folio-1\n";
    $disk->put('school.csv', $csv);
    $args = ['csv' => $disk->path('school.csv'), '--solo-nuevos' => true];
    $this->artisan('educacion:importar-padron', $args)->assertSuccessful();
    $disk->put('school.csv', str_replace('Nombre de prueba', 'Nombre distinto', $csv));
    $this->artisan('educacion:importar-padron', $args)->expectsOutputToContain('Fichas existentes omitidas: 1')->assertSuccessful();
    $this->assertDatabaseHas('enrollments', ['student_dni' => '99100301', 'student_name' => 'Nombre de prueba']);
});
