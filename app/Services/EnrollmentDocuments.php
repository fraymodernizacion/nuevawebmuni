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

                EnrollmentHistory::record($enrollment, 'Alta presencial');
                app(MunicipalMail::class)->school('recibida', $enrollment);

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
            EnrollmentHistory::record($record, 'Pre inscripción enviada');
            app(MunicipalMail::class)->school('recibida', $record);
        });
    }

    public function replaceDebt(Enrollment $entry, UploadedFile $file): void
    {
        $previous = $this->save($file, function (string $path) use ($entry): ?string {
            $record = Enrollment::query()->lockForUpdate()->findOrFail($entry->id);
            Gate::authorize('update', $record);
            if (! $record->submitted_at || $record->debt_review_status !== Enrollment::PAYMENT_CORRECTION) {
                throw ValidationException::withMessages(['debt' => 'No hay una corrección pendiente para el Libre Deuda.']);
            }
            $previous = $record->debt_path;
            $record->forceFill(['debt_path' => $path, 'debt_review_status' => null, 'debt_review_reason' => null])->save();
            EnrollmentHistory::record($record, 'Libre Deuda corregido');

            return $previous;
        });
        if ($previous !== null) {
            Storage::disk('local')->delete($previous);
        }
    }

    public function reviewDocument(Enrollment $entry, string $kind, string $version, string $decision, ?string $reason): void
    {
        $removed = DB::transaction(function () use ($entry, $kind, $version, $decision, $reason): ?string {
            $record = Enrollment::query()->lockForUpdate()->findOrFail($entry->id);
            Gate::authorize('manage', $record);
            $current = $kind === 'debt' ? $record->debtDocumentVersion() : $record->paymentDocumentVersion();
            $path = $record->{$kind.'_path'};
            if (! $record->submitted_at || $current !== $version) {
                throw ValidationException::withMessages(['version' => 'El archivo cambió. Actualizá la ficha.']);
            }
            $remove = $decision === 'remove';
            if (! $remove && ($kind !== 'debt' || $record->debt_review_status !== null)) {
                throw ValidationException::withMessages(['decision' => 'Este documento ya fue revisado.']);
            }
            if ($decision === Enrollment::PAYMENT_APPROVED && ! Storage::disk('local')->exists($path)) {
                throw ValidationException::withMessages(['version' => 'El archivo no está disponible.']);
            }
            $record->forceFill([
                $kind.'_path' => $remove ? null : $path,
                $kind.'_review_status' => $remove ? Enrollment::PAYMENT_CORRECTION : $decision,
                $kind.'_review_reason' => $decision === Enrollment::PAYMENT_APPROVED ? null : $reason,
            ])->save();
            $label = $kind === 'debt' ? 'Libre Deuda' : 'Comprobante de pago';
            $action = match ($decision) {
                'remove' => 'Archivo eliminado y nueva carga solicitada',
                Enrollment::PAYMENT_APPROVED => 'Documento aprobado',
                default => 'Corrección solicitada',
            };
            EnrollmentHistory::record($record, $action.' · '.$label, ['reason' => $record->{$kind.'_review_reason'}, 'version' => $version]);

            app(MunicipalMail::class)->school($decision === Enrollment::PAYMENT_APPROVED ? 'aprobado' : 'correccion', $record, $label);

            return $remove ? $path : null;
        }, attempts: 3);
        if ($removed !== null) {
            Storage::disk('local')->delete($removed);
        }
    }

    public function uploadPayment(Enrollment $enrollment, UploadedFile $file): void
    {
        $previous = $this->save($file, function (string $path) use ($enrollment): ?string {
            $record = Enrollment::query()->lockForUpdate()->findOrFail($enrollment->id);
            Gate::authorize('update', $record);
            if ($record->submitted_at === null) {
                throw ValidationException::withMessages(['payment' => 'Primero completá la PRE INSCRIPCIÓN.']);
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

            EnrollmentHistory::record($record, 'Comprobante de pago cargado');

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
            Gate::authorize('manage', $record);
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
            EnrollmentHistory::record($record, $decision === Enrollment::PAYMENT_APPROVED ? 'Pago aprobado' : 'Corrección de pago solicitada', ['reason' => $reason]);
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
            app(MunicipalMail::class)->school($decision === Enrollment::PAYMENT_APPROVED ? 'aprobado' : 'correccion', $record, 'Comprobante de pago');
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
