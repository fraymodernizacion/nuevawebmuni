<?php

namespace App\Services;

use App\Models\Enrollment;
use App\Models\User;
use Closure;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Throwable;

class EnrollmentDocuments
{
    public const array FILE_RULES = ['file', 'mimes:pdf,png,jpg,jpeg', 'max:20480'];

    /** @param array<string, mixed> $input */
    public function create(array $input, string $guardianDni, string $source): Enrollment
    {
        $paymentPath = isset($input['payment']) ? $this->store($input['payment']) : null;

        try {
            return $this->save($input['debt'], function (string $path) use ($input, $guardianDni, $source, $paymentPath): Enrollment {
                $enrollment = new Enrollment([
                    ...Arr::only($input, ['student_dni', 'student_name', 'guardian_phone', 'level', 'grade', 'division', 'modality', 'prior_reference', 'alternate_guardian_dni']),
                    'cycle' => EducationCalendar::CYCLE,
                    'guardian_dni' => $guardianDni,
                    'source' => $source,
                ]);

                $contact = Arr::except($input['contact'] ?? [], ['student.name', 'guardian.phone']);
                $enrollment->forceFill([
                    'debt_path' => $path,
                    'payment_path' => $paymentPath,
                    'submitted_at' => now(),
                    'portal_form' => $input['portal_form'] ?? null,
                    'contact_profile' => $contact === [] ? null : EnrollmentContactProfile::reviewed($enrollment, $contact)['contact_profile'],
                ])->save();

                return $enrollment;
            });
        } catch (Throwable $exception) {
            if ($paymentPath !== null) {
                Storage::disk('local')->delete($paymentPath);
            }

            if ($exception instanceof UniqueConstraintViolationException) {
                throw ValidationException::withMessages([
                    'student_dni' => 'Ya existe una ficha para ese DNI. Si no aparece en tu cuenta, consultá con Secretaría.',
                ]);
            }

            throw $exception;
        }
    }

    /**
     * @param  array<string, array<string, string|null>>  $contact
     * @param  array{version: int, fields: list<array<string, mixed>>, answers: array<string, string|null>}|null  $portalForm
     */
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
            if ($record->payment_review_status === Enrollment::PAYMENT_APPROVED) {
                throw ValidationException::withMessages(['payment' => 'El comprobante ya fue aprobado por Secretaría.']);
            }

            $previous = $record->payment_path;
            $record->forceFill([
                'payment_path' => $path,
                'payment_review_status' => null,
                'payment_review_reason' => null,
            ])->save();

            return $previous;
        });

        if ($previous !== null) {
            Storage::disk('local')->delete($previous);
        }
    }

    public function reviewPayment(Enrollment $enrollment, User $reviewer, string $version, string $decision, ?string $reason): void
    {
        DB::transaction(function () use ($enrollment, $reviewer, $version, $decision, $reason): void {
            $record = Enrollment::query()->lockForUpdate()->findOrFail($enrollment->id);
            if ($record->submitted_at === null || $record->paymentDocumentVersion() !== $version) {
                throw ValidationException::withMessages(['payment_version' => 'El comprobante cambió. Actualizá la ficha y revisá el archivo vigente.']);
            }
            if ($record->payment_review_status !== null) {
                throw ValidationException::withMessages(['decision' => 'Este comprobante ya fue revisado.']);
            }
            if ($decision === Enrollment::PAYMENT_APPROVED && ! Storage::disk('local')->exists($record->payment_path ?? '')) {
                throw ValidationException::withMessages(['decision' => 'El archivo no está disponible para aprobarlo.']);
            }

            $reason = $decision === Enrollment::PAYMENT_CORRECTION ? $reason : null;
            DB::table('enrollment_payment_reviews')->insert([
                'enrollment_id' => $record->id,
                'reviewer_id' => $reviewer->id,
                'reviewer_name' => $reviewer->name,
                'decision' => $decision,
                'reason' => $reason,
                'payment_version' => $version,
                'reviewed_at' => now(),
            ]);
            $record->forceFill(['payment_review_status' => $decision, 'payment_review_reason' => $reason])->save();
        }, attempts: 3);
    }

    /**
     * @template T
     *
     * @param  Closure(string): T  $persist
     * @return T
     */
    private function save(UploadedFile $file, Closure $persist): mixed
    {
        $path = $this->store($file);

        try {
            return DB::transaction(fn () => $persist($path), attempts: 3);
        } catch (Throwable $exception) {
            Storage::disk('local')->delete($path);

            throw $exception;
        }
    }

    private function store(UploadedFile $file): string
    {
        $path = $file->storeAs('school-documents', Str::uuid().'.'.$file->extension(), 'local');
        if ($path === false) {
            throw new RuntimeException('No se pudo guardar el documento escolar.');
        }

        return $path;
    }
}
