<?php

use App\Models\Enrollment;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

it('imports only validated destination data, supports dry runs and preserves submitted files', function () {
    $path = tempnam(sys_get_temp_dir(), 'school-roster-');

    try {
        file_put_contents($path, "alumno_dni,alumno_nombre,tutor_dni,tutor2_dni,nivel_2027,curso_2027,modalidad_2026,referencia_2026\n"
            ."99100301,Nombre de prueba,99000301,,secundario,2,agro,folio-1\n"
            ."99100302,Otro nombre,99000301,,secundario,1,MMO,folio-2\n"
            ."99100303,Por revisar,99000301,,secundario,3,,folio-3\n");

        $this->artisan('educacion:importar-padron', ['csv' => $path, '--dry-run' => true])->assertSuccessful();
        $this->assertDatabaseCount('enrollments', 0);
        $this->artisan('educacion:importar-padron', ['csv' => $path])->assertSuccessful();
        $this->assertDatabaseCount('enrollments', 3);
        $first = Enrollment::query()->where('student_dni', '99100301')->firstOrFail();
        expect($first->modality)->toBe('AGRO');
        $this->assertDatabaseHas('enrollments', ['student_dni' => '99100302', 'modality' => null]);

        $first->forceFill(['submitted_at' => now(), 'debt_path' => 'protected.pdf'])->save();
        $this->artisan('educacion:importar-padron', ['csv' => $path])->assertSuccessful();
        $this->assertDatabaseCount('enrollments', 3);
        expect($first->refresh()->debt_path)->toBe('protected.pdf');
    } finally {
        unlink($path);
    }
});

it('imports the existing guardian phone without erasing it on a later import without phone', function () {
    $path = tempnam(sys_get_temp_dir(), 'school-phone-');
    $headers = 'alumno_dni,alumno_nombre,tutor_dni,tutor2_dni,nivel_2027,curso_2027,modalidad_2026,referencia_2026';
    $row = '99100309,Nombre de prueba,99000301,,primario,4,,folio-9';

    try {
        file_put_contents($path, "{$headers},tutor_tel1\n{$row},3834000000\n");
        $this->artisan('educacion:importar-padron', ['csv' => $path])->assertSuccessful();
        $this->assertDatabaseHas('enrollments', ['student_dni' => '99100309', 'guardian_phone' => '3834000000']);

        file_put_contents($path, "{$headers}\n{$row}\n");
        $this->artisan('educacion:importar-padron', ['csv' => $path])->assertSuccessful();
        $this->assertDatabaseHas('enrollments', ['student_dni' => '99100309', 'guardian_phone' => '3834000000']);
    } finally {
        unlink($path);
    }
});

test('promotes active 2026 pupils preserving divisions and continuing modalities', function () {
    $path = tempnam(sys_get_temp_dir(), 'escuela-promocion-');
    try {
        file_put_contents($path, "id_inscripcion,estado,modalidad,alumno_apellido,alumno_nombre,alumno_dni,nivel,grado_anio,alumno_seccion,tutor_dni,tutor2_dni\n"
            ."EDU-1,PREINSCRIPTO,NINGUNA,Prueba,Ana,99124001.0,inicial,Sala de 5 años,C,33000222.0,\n"
            ."EDU-2,PREINSCRIPTO,NINGUNA,Prueba,Luz,99124002,primario,6° Grado,B,33000222,\n"
            ."EDU-3,PREINSCRIPTO,AGRO,Prueba,Eva,99124003,secundario,1° Año,A,33000222,\n"
            ."EDU-4,PREINSCRIPTO,MMO,Prueba,Sol,99124004,secundario,7° Año,A,33000222,\n"
            ."EDU-5,ANULADO,NINGUNA,Prueba,Lía,99124005,primario,1° Grado,A,33000222,\n");

        $this->artisan('educacion:importar-padron', ['csv' => $path, '--promover-2026' => true, '--dry-run' => true])
            ->expectsOutputToContain('Importables: 3.')->assertSuccessful();
        expect(Enrollment::query()->count())->toBe(0);

        $this->artisan('educacion:importar-padron', ['csv' => $path, '--promover-2026' => true])
            ->expectsOutputToContain('Egresados de 7.º: 1. Registros de origen no vigentes: 1.')->assertSuccessful();

        $entries = Enrollment::query()->orderBy('student_dni')->get();
        expect($entries)->toHaveCount(3)
            ->and($entries[0]->course())->toBe('1.º grado · Primario · División C')
            ->and($entries[0]->guardian_dni)->toBe('33000222')
            ->and($entries[1]->course())->toBe('1.º año · Secundario')
            ->and($entries[1]->division)->toBeNull()
            ->and($entries[1]->modality)->toBeNull()
            ->and($entries[2]->course())->toBe('2.º año · Secundario · División A')
            ->and($entries[2]->modality)->toBe('AGRO');
    } finally {
        unlink($path);
    }
});
