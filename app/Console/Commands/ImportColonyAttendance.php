<?php

namespace App\Console\Commands;

use App\Models\ColonyAttendance;
use App\Models\ColonyRegistration;
use App\Support\ColonyRegistrationData;
use Carbon\Exceptions\InvalidFormatException;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

class ImportColonyAttendance extends Command
{
    protected $signature = 'colonias:importar-asistencias-2026 {csv : Ruta al CSV de asistencias} {--dry-run : Validar sin guardar}';

    protected $description = 'Importar el control histórico de asistencia a Colonias 2026';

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

            $columns = array_map(fn ($value): string => $this->normalize((string) $value), fgetcsv($file, 0, $delimiter, '"', '') ?: []);
            $dniColumn = $this->column($columns, ['dni', 'dni nino', 'dni del nino', 'dni participante', 'dni del participante', 'documento']);
            $dateColumn = $this->column($columns, ['fecha', 'fecha de asistencia', 'fecha asistencia', 'date']);
            $timeColumn = $this->column($columns, ['hora', 'hora de asistencia', 'hora asistencia', 'time']);
            $venueColumn = $this->column($columns, ['sede', 'ubicacion', 'location']);

            if ($dniColumn === null || $dateColumn === null) {
                $this->error('El CSV de asistencias debe incluir las columnas DNI y Fecha. Hora y Sede son opcionales.');

                return self::FAILURE;
            }

            $year = (int) config('colonies.previous_year');
            $timezone = config('colonies.timezone');
            $registrations = ColonyRegistration::query()->where('year', $year)->pluck('id', 'child_key');
            $seen = [];
            $added = $duplicates = $rejected = 0;
            $line = 1;

            while (($row = fgetcsv($file, 0, $delimiter, '"', '')) !== false) {
                $line++;
                $row = array_map(fn ($cell): string => trim((string) $cell), $row);
                if (! array_filter($row, fn (string $cell): bool => $cell !== '')) {
                    continue;
                }

                $dni = ColonyRegistrationData::dni($row[$dniColumn] ?? '');
                $date = $this->parse($row[$dateColumn] ?? '', ['Y-m-d', 'd/m/Y', 'j/n/Y', 'j/m/Y', 'd/n/Y'], $timezone);
                $timeText = $timeColumn === null ? '' : ($row[$timeColumn] ?? '');
                $normalizedTime = preg_replace('/[\p{Z}\s]*([ap])\.[\p{Z}\s]*m\.\z/u', ' $1m', Str::lower($timeText)) ?? $timeText;
                $time = $this->parse($normalizedTime, ['H:i:s', 'G:i:s', 'H:i', 'G:i', 'h:i a', 'g:i a'], $timezone);
                $venueText = $venueColumn === null ? '' : $this->normalize($row[$venueColumn] ?? '');
                $venue = match ($venueText) {
                    'evita', 'polideportivo evita', 'polid. evita', 'sede evita' => 'EVITA',
                    'campo', 'club de campo', 'club de campo municipal', 'sede campo' => 'CAMPO',
                    default => null,
                };

                if (! preg_match('/^\d{7,8}$/D', $dni) || ! $date || $date->year !== $year || ($timeText !== '' && ! $time) || ($venueText !== '' && ! $venue)) {
                    $this->warn("Registro CSV $line omitido: DNI, fecha, hora o sede inválidos.");
                    $rejected++;

                    continue;
                }

                $registrationId = $registrations->get(ColonyRegistrationData::identityKey($dni));
                if (! $registrationId) {
                    $this->warn("Registro CSV $line omitido: participante sin inscripción en el padrón $year.");
                    $rejected++;

                    continue;
                }

                $attributes = ['colony_registration_id' => $registrationId, 'attended_on' => $date->toDateString()];
                $key = $registrationId.':'.$attributes['attended_on'];
                if (isset($seen[$key]) || ColonyAttendance::query()->where($attributes)->exists()) {
                    $duplicates++;

                    continue;
                }

                $seen[$key] = true;
                $timestamp = $time ? $date->copy()->setTimeFrom($time)->setTimezone(config('app.timezone')) : null;
                if (! $this->option('dry-run') && ! ColonyAttendance::query()->insertOrIgnore([
                    ...$attributes,
                    'location' => $venue,
                    'created_at' => $timestamp,
                    'updated_at' => now(),
                ])) {
                    $duplicates++;

                    continue;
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

    private function normalize(string $value): string
    {
        return Str::lower(Str::ascii(trim(Str::replace("\xEF\xBB\xBF", '', $value))));
    }

    /** @param list<string> $columns
     * @param  list<string>  $aliases
     */
    private function column(array $columns, array $aliases): ?int
    {
        foreach ($columns as $index => $column) {
            if (in_array($column, $aliases, true)) {
                return $index;
            }
        }

        return null;
    }

    /** @param list<string> $formats */
    private function parse(string $value, array $formats, string $timezone): ?Carbon
    {
        foreach ($formats as $format) {
            try {
                $parsed = Carbon::createFromFormat('!'.$format, $value, $timezone);
                if ($parsed && $parsed->format($format) === $value) {
                    return $parsed;
                }
            } catch (InvalidFormatException) {
                continue;
            }
        }

        return null;
    }
}
