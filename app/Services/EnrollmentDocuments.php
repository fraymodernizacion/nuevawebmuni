<?php

namespace App\Services;

use App\Models\Enrollment;
use Closure;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Throwable;

class EnrollmentDocuments
{
    /** @param array<string, mixed> $input */
    public function create(array $input, string $guardianDni, string $source): Enrollment
    {
        try {
            return $this->save($input['debt'], function (string $path) use ($input, $guardianDni, $source): Enrollment {
                $enrollment = new Enrollment([
                    ...Arr::only($input, ['student_dni', 'student_name', 'guardian_phone', 'level', 'grade']),
                    'cycle' => EducationCalendar::CYCLE,
                    'guardian_dni' => $guardianDni,
                    'source' => $source,
                ]);

                $enrollment->forceFill(['debt_path' => $path, 'submitted_at' => now(), 'portal_form' => $input['portal_form'] ?? null])->save();

                return $enrollment;
            });
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages([
                'student_dni' => 'Ya existe una ficha para ese DNI. Si no aparece en tu cuenta, consultá con Secretaría.',
            ]);
        }
    }

    /** @param array<string, array<string, string|null>> $contact */
    public function submit(Enrollment $enrollment, UploadedFile $file, array $contact, ?array $portalForm = null): void
    {
        $this->save($file, function (string $path) use ($enrollment, $contact, $portalForm): void {
            $record = Enrollment::query()->lockForUpdate()->findOrFail($enrollment->id);
            Gate::authorize('update', $record);
            if ($record->submitted_at !== null || $record->level === null || $record->grade === null) {
                throw ValidationException::withMessages(['debt' => 'Esta ficha ya fue enviada o requiere revisión de Secretaría.']);
            }

            $record->forceFill([
                ...EnrollmentContactProfile::reviewed($record, $contact),
                'contact_reviewed_at' => now(),
                'portal_form' => $portalForm,
                'debt_path' => $path,
                'submitted_at' => now(),
            ])->save();
        });
    }

    public function uploadPayment(Enrollment $enrollment, UploadedFile $file): void
    {
        $previous = $this->save($file, function (string $path) use ($enrollment): ?string {
            $record = Enrollment::query()->lockForUpdate()->findOrFail($enrollment->id);
            Gate::authorize('update', $record);
            if ($record->submitted_at === null) {
                throw ValidationException::withMessages(['payment' => 'Primero completá la preinscripción.']);
            }

            $previous = $record->payment_path;
            $record->forceFill(['payment_path' => $path])->save();

            return $previous;
        });

        if ($previous !== null) {
            Storage::disk('local')->delete($previous);
        }
    }

    /**
     * @template T
     *
     * @param  Closure(string): T  $persist
     * @return T
     */
    private function save(UploadedFile $file, Closure $persist): mixed
    {
        $path = $file->store('school-documents', 'local');
        if ($path === false) {
            throw new RuntimeException('No se pudo guardar el documento escolar.');
        }

        try {
            return DB::transaction(fn () => $persist($path), attempts: 3);
        } catch (Throwable $exception) {
            Storage::disk('local')->delete($path);

            throw $exception;
        }
    }
}
