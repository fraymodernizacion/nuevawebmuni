<?php

use App\Models\Workshop;
use App\Models\WorkshopProfile;
use App\Models\WorkshopRegistration;
use App\Services\Inventory\InventoryExcelImporter;
use App\Services\WorkshopCovers;
use App\Services\WorkshopImporter;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;

/** @param array<string,array<int,array<int,string>>> $sheets */
function workshopWorkbook(array $sheets): string
{
    $file = tempnam(sys_get_temp_dir(), 'talleres');
    $zip = new ZipArchive;
    $zip->open($file, ZipArchive::OVERWRITE);
    $workbook = '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>';
    $relationships = '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
    $index = 0;
    foreach ($sheets as $name => $rows) {
        $index++;
        $workbook .= '<sheet name="'.$name.'" r:id="rId'.$index.'"/>';
        $relationships .= '<Relationship Id="rId'.$index.'" Target="worksheets/sheet'.$index.'.xml"/>';
        $xml = '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>';
        foreach ($rows as $number => $cells) {
            $xml .= '<row r="'.$number.'">';
            foreach ($cells as $offset => $value) {
                $column = ($offset >= 26 ? 'A' : '').chr(65 + $offset % 26);
                $xml .= '<c r="'.$column.$number.'" t="inlineStr"><is><t>'.htmlspecialchars($value, ENT_XML1).'</t></is></c>';
            }
            $xml .= '</row>';
        }
        $zip->addFromString('xl/worksheets/sheet'.$index.'.xml', $xml.'</sheetData></worksheet>');
    }
    $zip->addFromString('xl/workbook.xml', $workbook.'</sheets></workbook>');
    $zip->addFromString('xl/_rels/workbook.xml.rels', $relationships.'</Relationships>');
    $zip->close();

    return $file;
}

it('imports the legacy workbook once, keeps colony children separate and preserves manual changes', function () {
    $date = '2026-02-01T10:00:00.000Z';
    $path = workshopWorkbook([
        'Talleres' => [1 => explode(' ', 'ID Nombre Descripcion Dias Horario EdadMinima EdadMaxima Cupo Sede Imagen Habilitado Icono Vineta Instructor LinkUbicacion Cronograma CupoCompletoForzado'),
            2 => ['A', 'Arte', 'Dibujo', 'Lunes', '16 h', '6', '12', '30', 'Centro', 'data:image/jpeg;base64,'.base64_encode(UploadedFile::fake()->image('foto.jpg')->get()), '1', 'Palette', 16 => '1']],
        'Inscripciones' => [1 => explode(' ', 'Timestamp Taller Nombre DNI FechaNacimiento Edad Direccion Localidad Barrio Genero GrupoSanguineo Telefono Email TutorNombre TutorDNI TutorTelefono TutorEmail TutorRelacion EmergenciaNombre EmergenciaTelefono EmergenciaRelacion EnfermedadCronica Alergias Medicacion LimitacionFisica ObraSocial AutorizacionImagen DeclaracionJurada'),
            2 => [$date, 'A', 'Sol', '5.7123456E7', '2017-01-02', 14 => '32123456', 22 => 'Prueba'],
            3 => [$date, 'COLONIAS_2026_BASE', 'Luz', '58123456', '2018-09-03', 14 => '32123456'],
            4 => [$date, 'COLONIAS_2026_BASE', 'Sin vínculo', '59123456', '2017-02-03']],
        'Asistencias' => [1 => explode(' ', 'Timestamp Fecha DNI Nombre Taller Hora'),
            2 => [$date, '46023.0', '57123456', 'Sol', 'A'],
            3 => [$date, '46023.0', '57123456', 'Sol', 'A'],
            4 => [$date, '46023.0', '58123456', 'Luz', 'COLONIAS_2026_BASE'],
            5 => [$date, '46023.0', '59123456', 'Sin vínculo', 'A']],
        'Configuracion' => [1 => ['Clave', 'Valor', 'Descripcion'], 2 => ['inscripcionesHabilitadas', '1']],
    ]);
    try {
        $service = app(WorkshopImporter::class);
        $stats = $service->import($path, true);
        expect(Workshop::count())->toBe(0)->and($stats['asistencias repetidas'])->toBe(1)->and($stats['asistencias sin inscripción'])->toBe(1);
        $this->artisan('talleres:importar-2026', ['archivo' => $path])->assertSuccessful();
        $workshop = Workshop::sole();
        expect($workshop->icon)->toBe('Palette')->and($workshop->cover_hash)->toHaveLength(64);
        $workshop->update(['icon' => 'Star']);
        app(WorkshopCovers::class)->update($workshop, null, true);
        $this->artisan('talleres:importar-2026', ['archivo' => $path, '--solo-portadas' => true])->assertSuccessful();
        expect($workshop->fresh()->icon)->toBe('Star')->and($workshop->fresh()->cover_hash)->toBeNull();
        $workshop->update(['icon' => null]);
        $this->artisan('talleres:importar-2026', ['archivo' => $path, '--solo-portadas' => true])->assertSuccessful();
        expect($workshop->fresh()->icon)->toBe('Palette')->and($workshop->fresh()->cover_hash)->toHaveLength(64);
        expect($workshop->forced_full)->toBeTrue()->and($workshop->registrations()->count())->toBe(0)->and($workshop->history()->where('season', 2026)->count())->toBe(1);
        expect(WorkshopProfile::count())->toBe(3)->and(WorkshopProfile::whereNull('owner_key')->count())->toBe(1);
        $record = WorkshopRegistration::sole();
        expect($record->data['dni'])->toBe('57123456')->and($record->getRawOriginal('data'))->not->toContain('Prueba');
        $record->update(['participant_key' => null]);
        $workshop->update(['name' => 'Nuevo nombre']);
        $service->import($path);
        expect($workshop->fresh()->name)->toBe('Nuevo nombre')->and($workshop->registrations()->count())->toBe(0);
        expect(DB::table('workshop_attendances')->sole()->attended_on)->toBe('2026-01-01');
    } finally {
        unlink($path);
    }
});

it('keeps inventory imports working through the shared reader', function () {
    $path = workshopWorkbook(['CONTROL DE INVENTARIO' => [6 => ['A-1', 'Prueba', '2']]]);
    try {
        expect(app(InventoryExcelImporter::class)->import($path))->toBe(['items' => 1, 'movements' => 1]);
    } finally {
        unlink($path);
    }
});
