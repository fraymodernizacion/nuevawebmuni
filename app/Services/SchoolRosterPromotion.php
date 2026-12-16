<?php

namespace App\Services;

use App\Models\Enrollment;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use InvalidArgumentException;

class SchoolRosterPromotion
{
    public const array HEADERS = [
        'id_inscripcion', 'estado', 'modalidad', 'alumno_apellido', 'alumno_nombre', 'alumno_dni',
        'nivel', 'grado_anio', 'alumno_seccion', 'tutor_dni', 'tutor2_dni',
    ];

    /** @param array<string, string> $row */
    public function promote(array $row, int $line): ?array
    {
        $level = Str::lower($row['nivel']);
        $grade = preg_match('/\b([1-7])\b/u', $row['grado_anio'], $parts) ? (int) $parts[1] : 0;

        if (! in_array($grade, Enrollment::GRADES[$level] ?? [], true)) {
            throw new InvalidArgumentException("Fila {$line}: curso de origen inválido.");
        }

        if ($level === 'secundario' && $grade === max(Enrollment::GRADES['secundario'])) {
            return null;
        }

        [$nextLevel, $nextGrade] = match (true) {
            $level === 'inicial' && $grade === 5 => ['primario', 1],
            $level === 'primario' && $grade === 6 => ['secundario', 1],
            default => [$level, $grade + 1],
        };

        $guardianDni = $this->dni($row['tutor_dni']);
        $alternateDni = $this->dni($row['tutor2_dni']);
        $name = Str::squish($row['alumno_nombre'].' '.$row['alumno_apellido']);
        $profile = [
            'student' => [
                'name' => $name,
                'address' => $row['alumno_domicilio'] ?? null,
                'birth_date' => $this->birthDate($row['alumno_fecnac'] ?? ''),
            ],
            'guardian' => $this->guardian($row, 'tutor'),
        ];

        if ($alternateDni !== '' && $alternateDni !== $guardianDni) {
            $profile['alternate_guardian'] = $this->guardian($row, 'tutor2');
        }

        return [
            'alumno_dni' => $this->dni($row['alumno_dni']),
            'alumno_nombre' => $name,
            'tutor_dni' => $guardianDni,
            'tutor2_dni' => $alternateDni === $guardianDni ? '' : $alternateDni,
            'tutor_tel1' => $profile['guardian']['phone'] ?? '',
            'nivel_2027' => $nextLevel,
            'curso_2027' => (string) $nextGrade,
            'division_2027' => $nextLevel === 'secundario' && $nextGrade === 1 ? '' : Str::upper($row['alumno_seccion']),
            'modalidad_2026' => $row['modalidad'],
            'referencia_2026' => $row['id_inscripcion'],
            'contacto_json' => json_encode($profile, JSON_THROW_ON_ERROR),
        ];
    }

    private function dni(string $value): string
    {
        if (preg_match('/\A[0-9]{1,2}\.[0-9]{3}\.[0-9]{3}\z/', $value)) {
            return str_replace('.', '', $value);
        }

        return preg_replace('/\A([0-9]+)\.0+\z/', '$1', $value) ?? $value;
    }

    private function birthDate(string $value): ?string
    {
        foreach (['Y-m-d', 'd/m/Y', 'j/n/Y'] as $format) {
            if (! Validator::make(['date' => $value], ['date' => ['required', "date_format:{$format}", 'before_or_equal:today']])->fails()) {
                return CarbonImmutable::createFromFormat('!'.$format, $value)->toDateString();
            }
        }

        return null;
    }

    private function guardian(array $row, string $prefix): array
    {
        $email = $row[$prefix.'_email'] ?? '';

        return [
            'name' => Str::squish(($row[$prefix.'_nombre'] ?? '').' '.($row[$prefix.'_apellido'] ?? '')),
            'relationship' => $row[$prefix.'_parentesco'] ?? null,
            'phone' => $this->dni($row[$prefix.'_tel1'] ?? ''),
            'alternate_phone' => $this->dni($row[$prefix.'_tel2'] ?? ''),
            'email' => filter_var($email, FILTER_VALIDATE_EMAIL) ? $email : null,
            'address' => implode(', ', array_filter([
                Str::squish(($row[$prefix.'_calle'] ?? '').' '.($row[$prefix.'_casa'] ?? '')),
                $row[$prefix.'_barrio'] ?? null,
            ])),
        ];
    }
}
