<?php

namespace App\Console\Commands;

use App\Models\Enrollment;
use App\Services\EducationCalendar;
use App\Services\EnrollmentContactProfile;
use App\Services\SchoolRosterPromotion;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use InvalidArgumentException;

class ImportSchoolRoster extends Command
{
    protected $signature = 'educacion:importar-padron {csv : CSV UTF-8 escolar} {--promover-2026 : Avanzar al siguiente curso desde el listado 2026} {--solo-nuevos : Conservar también las fichas pendientes existentes} {--dry-run : Validar sin guardar}';

    protected $description = 'Importa el padrón escolar para el ciclo 2027';

    private const array HEADERS = [
        'alumno_dni', 'alumno_nombre', 'tutor_dni', 'tutor2_dni',
        'nivel_2027', 'curso_2027', 'modalidad_2026', 'referencia_2026',
    ];

    public function handle(SchoolRosterPromotion $promotion): int
    {
        $path = $this->argument('csv');
        if (! is_string($path) || ! is_file($path) || ! is_readable($path) || ! ($file = fopen($path, 'r'))) {
            $this->error('No se pudo abrir el CSV.');

            return self::FAILURE;
        }

        try {
            $firstLine = fgets($file);
            $separator = $firstLine !== false && substr_count($firstLine, ';') > substr_count($firstLine, ',') ? ';' : ',';
            rewind($file);
            $header = fgetcsv($file, separator: $separator, escape: '');
            if ($header) {
                $header[0] = preg_replace('/^\xEF\xBB\xBF/', '', $header[0]);
            }
            $promote = (bool) $this->option('promover-2026');
            $headers = $promote ? SchoolRosterPromotion::HEADERS : self::HEADERS;
            $optional = ['tutor_tel1', 'contacto_json', 'division_2027'];
            if (! $header || count($header) !== count(array_unique($header))
                || array_diff($headers, $header) || (! $promote && array_diff($header, [...$headers, ...$optional]))) {
                throw new InvalidArgumentException('Encabezados esperados: '.implode(', ', $headers).'.');
            }

            $rows = [];
            $inactive = $graduates = 0;
            $line = 1;
            while (($row = fgetcsv($file, separator: $separator, escape: '')) !== false) {
                $line++;
                if ($row === [null]) {
                    continue;
                }
                if (count($header) !== count($row)) {
                    throw new InvalidArgumentException("Fila {$line}: cantidad de columnas inválida.");
                }
                $input = array_combine($header, array_map(fn ($value): string => trim((string) $value), $row));
                if ($promote) {
                    if (strtoupper($input['estado']) !== 'PREINSCRIPTO') {
                        $inactive++;

                        continue;
                    }

                    $input = $promotion->promote($input, $line);
                    if ($input === null) {
                        $graduates++;

                        continue;
                    }
                }

                $normalized = $this->normalize($input, $line);
                if (isset($rows[$normalized['student_dni']])) {
                    throw new InvalidArgumentException("Fila {$line}: DNI duplicado en el archivo.");
                }
                $rows[$normalized['student_dni']] = $normalized;
            }

            $changes = DB::transaction(function () use ($rows): array {
                $changes = ['importables' => 0, 'omitidas' => 0, 'revisar' => 0];
                foreach ($rows as $row) {
                    $record = Enrollment::query()->where('cycle', EducationCalendar::CYCLE)
                        ->where('student_dni', $row['student_dni'])->lockForUpdate()->first();
                    if ($record && ($this->option('solo-nuevos') || $record->source !== 'roster' || $record->submitted_at !== null)) {
                        $changes['omitidas']++;

                        continue;
                    }

                    $record ??= new Enrollment(['cycle' => EducationCalendar::CYCLE, 'source' => 'roster']);
                    $record->fill($row);
                    $changes['importables']++;
                    if ($record->hasAcademicReview()) {
                        $changes['revisar']++;
                    }
                    if (! $this->option('dry-run')) {
                        $record->save();
                    }
                }

                return $changes;
            });

            $this->info(sprintf('%s: %d. Fichas existentes omitidas: %d. Requieren revisión: %d.',
                $this->option('dry-run') ? 'Importables' : 'Importadas', $changes['importables'], $changes['omitidas'], $changes['revisar']));

            if ($promote) {
                $this->info("Egresados de 7.º: {$graduates}. Registros de origen no vigentes: {$inactive}.");
            }

            return self::SUCCESS;
        } catch (InvalidArgumentException $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        } finally {
            fclose($file);
        }
    }

    /**
     * @param  array<array-key, string>  $row
     * @return array{
     *     student_dni: string, student_name: string, guardian_dni: string, alternate_guardian_dni: string|null,
     *     level: string|null, grade: int|null, modality: string|null, prior_reference: string,
     *     division?: string|null, guardian_phone?: string, contact_profile?: array<array-key, mixed>
     * }
     */
    private function normalize(array $row, int $line): array
    {
        $level = $row['nivel_2027'];
        $grade = $row['curso_2027'];
        $modality = strtoupper($row['modalidad_2026']);
        $phone = $row['tutor_tel1'] ?? '';
        $division = strtoupper($row['division_2027'] ?? '');
        $validDni = fn (string $dni): bool => preg_match('/^\d{7,8}$/D', $dni) === 1;

        if (! $validDni($row['alumno_dni']) || ! $validDni($row['tutor_dni'])
            || ($row['tutor2_dni'] !== '' && ! $validDni($row['tutor2_dni']))
            || $row['alumno_nombre'] === '' || mb_strlen($row['alumno_nombre']) > 160
            || mb_strlen($phone) > 35
            || ($division !== '' && ! preg_match('/\A[A-Z0-9]{1,12}\z/', $division))
            || $row['referencia_2026'] === '' || mb_strlen($row['referencia_2026']) > 100
            || ($level !== '' && ! isset(Enrollment::GRADES[$level]))
            || ($grade !== '' && (! ctype_digit($grade) || ! in_array((int) $grade, Enrollment::GRADES[$level] ?? [], true)))
            || ! in_array($modality, ['', 'NINGUNA', ...array_keys(Enrollment::MODALITIES)], true)) {
            throw new InvalidArgumentException("Fila {$line}: datos del padrón inválidos.");
        }

        $profile = null;
        if (($row['contacto_json'] ?? '') !== '') {
            $profile = json_decode($row['contacto_json'], true);
            if (! is_array($profile) || Validator::make(
                ['contact' => $profile],
                EnrollmentContactProfile::rules($row['tutor2_dni'] !== ''),
            )->fails()) {
                throw new InvalidArgumentException("Fila {$line}: datos de contacto inválidos.");
            }
        }

        $enrollment = [
            'student_dni' => $row['alumno_dni'],
            'student_name' => $row['alumno_nombre'],
            'guardian_dni' => $row['tutor_dni'],
            'alternate_guardian_dni' => $row['tutor2_dni'] ?: null,
            'level' => $level ?: null,
            'grade' => $grade === '' ? null : (int) $grade,
            'modality' => $level === 'secundario' && (int) $grade > 1 && isset(Enrollment::MODALITIES[$modality]) ? $modality : null,
            'prior_reference' => $row['referencia_2026'],
        ];

        if (array_key_exists('division_2027', $row)) {
            $enrollment['division'] = $division ?: null;
        }

        if ($phone !== '') {
            $enrollment['guardian_phone'] = $phone;
        }

        if ($profile !== null) {
            $enrollment['contact_profile'] = $profile;
        }

        return $enrollment;
    }
}
