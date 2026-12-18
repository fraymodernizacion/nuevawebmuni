<?php

namespace App\Services;

use App\Models\Workshop;
use App\Models\WorkshopProfile;
use App\Models\WorkshopRegistration;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

class WorkshopImporter
{
    public function __construct(private ExcelReader $reader, private WorkshopCovers $covers) {}

    /** @return array<string,int> */
    public function import(string $path, bool $preview = false, bool $coversOnly = false): array
    {

        $headers = [
            'Talleres' => 'ID Nombre Descripcion Dias Horario EdadMinima EdadMaxima Cupo Sede Imagen Habilitado Icono Vineta Instructor LinkUbicacion Cronograma CupoCompletoForzado',
            'Inscripciones' => 'Timestamp Taller Nombre DNI FechaNacimiento Edad Direccion Localidad Barrio Genero GrupoSanguineo Telefono Email TutorNombre TutorDNI TutorTelefono TutorEmail TutorRelacion EmergenciaNombre EmergenciaTelefono EmergenciaRelacion EnfermedadCronica Alergias Medicacion LimitacionFisica ObraSocial AutorizacionImagen DeclaracionJurada',
            'Asistencias' => 'Timestamp Fecha DNI Nombre Taller Hora',
            'Configuracion' => 'Clave Valor Descripcion',
        ];
        if ($coversOnly) {
            $headers = ['Talleres' => $headers['Talleres']];
        }
        $sheets = $this->reader->sheets($path, ...array_keys($headers));
        foreach ($headers as $sheet => $columns) {
            if (array_values($sheets[$sheet][1] ?? []) !== explode(' ', $columns)) {
                throw new RuntimeException("Encabezados inesperados en {$sheet}.");
            }
            unset($sheets[$sheet][1]);
        }
        $stats = ['talleres nuevos' => 0, 'fichas nuevas' => 0, 'inscripciones nuevas' => 0, 'asistencias nuevas' => 0, 'participantes de Colonias' => 0, 'asistencias de Colonias excluidas' => 0, 'asistencias repetidas' => 0, 'asistencias sin inscripción' => 0, 'fichas sin vínculo seguro' => 0];
        if ($coversOnly) {
            $stats = [];
        }
        $stats['portadas cargadas'] = 0;
        $stats['íconos asignados'] = 0;
        DB::beginTransaction();
        try {
            $workshops = [];
            foreach ($sheets['Talleres'] as $line => $row) {
                $id = trim($row['A'] ?? '');
                if ($id === '' && ! array_filter($row)) {
                    continue;
                }
                if (! $id || isset($workshops[$id]) || empty($row['B']) || empty($row['I']) || ! in_array($row['K'] ?? '', ['1', '0'], true)) {
                    throw new RuntimeException("Taller inválido o repetido en la fila {$line}.");
                }
                $workshop = Workshop::where('legacy_id', $id)->first() ?? new Workshop;
                if ($coversOnly && ! $workshop->exists) {
                    continue;
                }
                if (! $workshop->exists) {
                    $workshop->legacy_id = $id;
                    $workshop->fill([
                        'name' => trim($row['B']),
                        'description' => trim($row['C'] ?? '') ?: null,
                        'schedule' => $this->schedule($row),
                        'venue' => trim($row['I']),
                        'instructor' => trim($row['N'] ?? '') ?: null,
                        'min_age' => (int) $row['F'],
                        'max_age' => filled($row['G'] ?? null) ? (int) $row['G'] : null,
                        'capacity' => filled($row['H'] ?? null) ? (int) $row['H'] : null,
                        'open' => $row['K'] === '1',
                        'forced_full' => ($row['Q'] ?? '0') === '1',
                    ])->save();
                    $stats['talleres nuevos']++;
                }
                if ($this->covers->import($workshop, trim($row['J'] ?? ''), trim($row['L'] ?? ''))) {
                    $stats['íconos asignados']++;
                    if ($workshop->cover_hash) {
                        $stats['portadas cargadas']++;
                    }
                }
                $workshops[$id] = $workshop;
            }
            $profiles = [];
            $owners = [];
            $births = [];
            $registrations = [];
            $existing = $coversOnly ? collect() : WorkshopRegistration::whereNotNull('legacy_key')->get(['id', 'legacy_key', 'participant_key'])->keyBy('legacy_key');
            foreach ($sheets['Inscripciones'] ?? [] as $line => $row) {
                if (! array_filter($row)) {
                    continue;
                }
                $colony = $row['B'] === 'COLONIAS_2026_BASE';
                $profile = $this->personalData($row);
                $dni = $profile['dni'];
                if (! $colony && ! preg_match('/^[1-9][0-9]{6,7}$/D', $dni)) {
                    throw new RuntimeException("DNI inválido en Inscripciones, fila {$line}.");
                }
                $key = WorkshopRegistration::participantKey($dni);
                $births[$key][$profile['birth']] = true;
                $owner = WorkshopProfile::age($profile['birth']) >= 18 ? $dni : $this->number($row['O'] ?? '');
                if (preg_match('/^[1-9][0-9]{6,7}$/D', $dni) && preg_match('/^[1-9][0-9]{6,7}$/D', $owner) && ($owner !== $dni || WorkshopProfile::age($profile['birth']) >= 18)) {
                    $owners[$key][WorkshopRegistration::participantKey($owner)] = true;
                }
                $time = $this->date($row['A']);
                if (! isset($profiles[$key]) || $time > $profiles[$key]['time']) {
                    $profiles[$key] = ['data' => $profile, 'time' => $time, 'source' => $colony ? 'colonias_2026' : 'talleres_2026'];
                }
                if ($colony) {
                    $stats['participantes de Colonias']++;

                    continue;
                }
                $workshop = $workshops[$row['B']] ?? throw new RuntimeException("Taller desconocido en Inscripciones, fila {$line}.");
                $legacy = hash('sha256', $row['B'].'|'.$key);
                $record = $existing->get($legacy);
                if (! $record) {
                    $record = new WorkshopRegistration;
                    $record->legacy_key = $legacy;
                    $record->season = WorkshopRegistration::IMPORTED_SEASON;
                    $record->participant_key = $key;
                    $record->reference = (string) Str::uuid();
                    $record->created_at = $time;
                    $record->data = [...$profile,
                        'workshop_name' => $workshop->name,
                        'responsible' => ['name' => trim($row['N'] ?? '') ?: $profile['name'], 'dni' => $this->number($row['O'] ?? '') ?: $dni],
                        'image_consent' => ($row['AA'] ?? '') === 'SI',
                        'declaration' => ($row['AB'] ?? '') === 'SI',
                        'original' => $row,
                    ];
                    $workshop->history()->save($record);
                    $stats['inscripciones nuevas']++;
                }
                $registrations[$row['B']][$dni] = $record->id;
            }
            $known = $coversOnly ? collect() : WorkshopProfile::pluck('participant_key')->flip();
            foreach ($profiles as $key => $item) {
                $identities = $owners[$key] ?? [];
                $owner = count($identities) === 1 && count($births[$key]) === 1 ? array_key_first($identities) : null;
                if (! $owner) {
                    $stats['fichas sin vínculo seguro']++;
                }
                if (! $known->has($key)) {
                    WorkshopProfile::create(['owner_key' => $owner, 'participant_key' => $key, 'data' => $item['data'], 'source' => $item['source']]);
                    $stats['fichas nuevas']++;
                }
            }
            $attendance = [];
            foreach ($sheets['Asistencias'] ?? [] as $row) {
                if (! array_filter($row)) {
                    continue;
                }
                if ($row['E'] === 'COLONIAS_2026_BASE') {
                    $stats['asistencias de Colonias excluidas']++;

                    continue;
                }
                $id = $registrations[$row['E']][$this->number($row['C'])] ?? null;
                if (! $id) {
                    $stats['asistencias sin inscripción']++;

                    continue;
                }
                $day = $this->date($row['B'])->toDateString();
                if (isset($attendance[$id.'|'.$day])) {
                    $stats['asistencias repetidas']++;

                    continue;
                }
                $attendance[$id.'|'.$day] = ['registration_id' => $id, 'attended_on' => $day];
            }
            foreach (array_chunk($attendance, 300) as $chunk) {
                $stats['asistencias nuevas'] += DB::table('workshop_attendances')->insertOrIgnore($chunk);
            }
            if ($preview) {
                DB::rollBack();
            } else {
                DB::commit();
            }

            return $stats;
        } catch (\Throwable $exception) {
            DB::rollBack();
            throw $exception;
        }
    }

    /** @param array<string,string> $row */
    private function schedule(array $row): string
    {
        if (($row['E'] ?? '') === 'Horarios variables' && filled($row['P'] ?? null)) {
            return collect(json_decode($row['P'], true, flags: JSON_THROW_ON_ERROR))->map(fn (array $slot): string => $slot['dia'].' '.$slot['inicio'].' a '.$slot['fin'])->implode(' · ');
        }

        return trim($row['D']).' · '.trim($row['E']);
    }

    private function number(string $value): string
    {
        return is_numeric($value) ? sprintf('%.0f', (float) $value) : trim($value);
    }

    private function date(string $value): CarbonImmutable
    {
        if (is_numeric($value)) {
            return CarbonImmutable::parse('1899-12-30', 'UTC')->addSeconds((int) round((float) $value * 86400));
        }
        if (! preg_match('/^\d{4}-\d{2}-\d{2}/', $value)) {
            throw new RuntimeException('Fecha inválida en la planilla.');
        }

        return CarbonImmutable::parse($value);
    }

    /** @param array<string,string> $row
     * @return array<string,string> */
    private function personalData(array $row): array
    {
        $health = [];
        foreach (['V' => 'Enfermedad crónica', 'W' => 'Alergias', 'X' => 'Medicación', 'Y' => 'Limitación física'] as $column => $label) {
            if (filled($row[$column] ?? null)) {
                $health[] = $label.' · '.$row[$column];
            }
        }

        return [
            'name' => trim($row['C']), 'dni' => $this->number($row['D']), 'birth' => $this->date($row['E'])->toDateString(),
            'address' => implode(', ', array_unique(array_filter([$row['G'] ?? '', $row['I'] ?? '', $row['H'] ?? '']))),
            'phone' => $this->number(trim($row['L'] ?? '') ?: ($row['P'] ?? '')),
            'email' => trim($row['M'] ?? '') ?: trim($row['Q'] ?? ''),
            'relationship' => trim($row['R'] ?? ''), 'emergency' => trim($row['S'] ?? ''),
            'emergency_phone' => $this->number($row['T'] ?? ''), 'emergency_relationship' => trim($row['U'] ?? ''),
            'blood_type' => trim($row['K'] ?? ''), 'insurance' => trim($row['Z'] ?? ''), 'medical' => implode("\n", $health),
        ];
    }
}
