<?php

namespace App\Console\Commands;

use App\Models\ColonyRegistration;
use App\Support\ColonyRegistrationData;
use Carbon\Exceptions\InvalidFormatException;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

class ImportColonyRegistrations extends Command
{
    protected $signature = 'colonias:importar-2026 {csv : Ruta al CSV original de inscriptos} {--dry-run : Validar sin guardar}';

    protected $description = 'Importar el padrón 2026 desde un CSV exportado de la planilla original';

    public function handle(): int
    {
        $path = $this->argument('csv');
        $file = is_file($path) && is_readable($path) ? fopen($path, 'r') : false;
        if ($file === false) {
            $this->error('No se pudo abrir el CSV.');

            return self::FAILURE;
        }

        try {
            $header = fgets($file);
            $delimiter = $header !== false && substr_count($header, ';') > substr_count($header, ',') ? ';' : ',';
            rewind($file);
            $columns = fgetcsv($file, 0, $delimiter, '"', '');

            if (! $columns || count($columns) < 34 || ! Str::contains(Str::lower($columns[3] ?? ''), ['dni', 'documento']) || ! Str::contains(Str::lower($columns[13] ?? ''), ['dni', 'documento'])) {
                $this->error('El CSV debe tener los encabezados y el orden de columnas de la pestaña de inscriptos 2026.');

                return self::FAILURE;
            }

            $added = $duplicates = $rejected = 0;
            $line = 1;
            $seen = [];
            while (($row = fgetcsv($file, 0, $delimiter, '"', '')) !== false) {
                $line++;
                if (! array_filter($row, fn ($cell) => filled($cell))) {
                    continue;
                }

                $row = array_map(fn ($cell): string => trim((string) $cell), $row);
                $dni = ColonyRegistrationData::dni($row[3] ?? '');
                if (count($row) < 34 || ! isset(config('colonies.locations')[$row[1]]) || $row[2] === '' || ! preg_match('/^\d{7,8}$/D', $dni)) {
                    $this->warn("Registro CSV $line omitido: sede, nombre, DNI o estructura inválidos.");
                    $rejected++;

                    continue;
                }

                $attributes = [
                    'year' => config('colonies.previous_year'),
                    'child_key' => ColonyRegistrationData::identityKey($dni),
                ];
                if (isset($seen[$dni]) || ColonyRegistration::query()->where($attributes)->exists()) {
                    $duplicates++;

                    continue;
                }
                $seen[$dni] = true;

                if (! $this->option('dry-run')) {
                    $registration = ColonyRegistration::query()->firstOrCreate($attributes, $this->registration($row, $dni));
                    if (! $registration->wasRecentlyCreated) {
                        $duplicates++;

                        continue;
                    }
                }
                $added++;
            }

            $label = $this->option('dry-run') ? 'Importables' : 'Importados';
            $this->info("$label: $added. Duplicados: $duplicates. Omitidos: $rejected.");

            return $rejected ? self::FAILURE : self::SUCCESS;
        } finally {
            fclose($file);
        }
    }

    /** @param list<string> $row
     * @return array<string, mixed>
     */
    private function registration(array $row, string $dni): array
    {
        $guardian = ColonyRegistrationData::dni($row[13]);
        $email = Str::lower($row[17]);
        $child = [
            'childName' => $row[2], 'childDni' => $dni, 'childDob' => $this->date($row[4]),
            'childAddress' => $row[6], 'childAddressNumber' => $row[7], 'childNeighborhood' => $row[8],
            'childGender' => $row[9], 'childGenderOther' => $row[10], 'bloodType' => $row[11],
            'usesLineaFray' => $this->yes($row[33]),
        ];
        foreach (array_keys(ColonyRegistrationData::HEALTH_FIELDS) as $index => $flag) {
            $value = $row[22 + $index];
            $child[$flag] = $this->yes($value);
            $child[ColonyRegistrationData::HEALTH_FIELDS[$flag]] = $child[$flag] ? trim(Str::after($value, ':')) : '';
        }
        $family = [
            'guardianName' => $row[12], 'guardianDni' => $guardian, 'guardianRelation' => $row[14],
            'guardianPhone' => $row[15], 'guardianLandline' => $row[16], 'guardianEmail' => $email,
            'guardianAddressSame' => $row[18] === '', 'guardianAddress' => $row[18],
            'emergencyName' => $row[19], 'emergencyPhone' => $row[20], 'emergencyRelation' => $row[21],
            'authMedical' => $this->yes($row[29]), 'authActivities' => $this->yes($row[30]),
            'authImage' => $this->yes($row[31]), 'affidavitAccepted' => $this->yes($row[32]),
        ];

        return [
            'location' => $row[1],
            'guardian_key' => preg_match('/^\d{7,8}$/D', $guardian) ? ColonyRegistrationData::identityKey($guardian) : null,
            'reference' => Str::upper(Str::random(12)),
            'age' => ctype_digit($row[5]) && (int) $row[5] <= 99 ? (int) $row[5] : null,
            'assigned_days' => array_key_exists($row[34] ?? '', ColonyRegistrationData::DAYS) ? $row[34] : null,
            'source' => 'legacy',
            'data' => ['child' => $child, 'family' => $family],
        ];
    }

    private function date(string $value): ?string
    {
        foreach (['Y-m-d', 'd/m/Y', 'j/n/Y'] as $format) {
            try {
                $date = Carbon::createFromFormat('!'.$format, $value);
                if ($date && $date->format($format) === $value) {
                    return $date->toDateString();
                }
            } catch (InvalidFormatException) {
                continue;
            }
        }

        return null;
    }

    private function yes(string $value): bool
    {
        return preg_match('/^SI(?:\b|:)/', Str::upper(Str::ascii($value))) === 1;
    }
}
