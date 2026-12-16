<?php

namespace App\Http\Controllers;

use App\Models\Enrollment;
use App\Services\EducationCalendar;
use App\Services\EnrollmentContactProfile;
use App\Services\EnrollmentDocuments;
use App\Services\EnrollmentHistory;
use App\Services\ProcedureCatalog;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\ResponseHeaderBag;
use Symfony\Component\HttpFoundation\StreamedResponse;

class EnrollmentController extends Controller
{
    public function index(Request $request, EducationCalendar $calendar, ProcedureCatalog $catalog): Response
    {
        $user = $request->user();
        abort_unless($user->dni !== null, 403);
        $reserved = DB::table('modality_quotas')->where('cycle', EducationCalendar::CYCLE)->pluck('reserved', 'modality');

        $procedure = $catalog->get('escuela');
        $preOpen = $procedure['status'] === 'published' && $calendar->preEnrollmentOpen();

        return Inertia::render('education/enrollments', [
            'procedureForm' => $procedure['form'],
            'registrationsPaused' => $procedure['status'] !== 'published',
            'name' => $user->name,
            'preOpen' => $preOpen,
            'paymentOpen' => $calendar->paymentOpen(),
            'enrollments' => Enrollment::query()->where('cycle', EducationCalendar::CYCLE)
                ->forGuardian($user->dni)->orderBy('student_name')->get()->map(fn (Enrollment $entry): array => [
                    ...$entry->portalData(),
                    'contactProfile' => $preOpen && $entry->submitted_at === null && $entry->course() !== null
                        ? EnrollmentContactProfile::current($entry)
                        : null,
                ]),
            'modalities' => collect(Enrollment::MODALITIES)->map(
                fn (string $label, string $modality): array => [
                    'label' => $label,
                    'available' => Enrollment::CAPACITY - (int) ($reserved[$modality] ?? 0),
                ],
            ),
            'notice' => $request->session()->get('notice'),
        ]);
    }

    public function submit(Request $request, Enrollment $enrollment, EducationCalendar $calendar, EnrollmentDocuments $documents, ProcedureCatalog $catalog): RedirectResponse
    {
        Gate::authorize('update', $enrollment);
        abort_unless($calendar->preEnrollmentOpen(), 403);
        $input = $request->validate([
            'debt' => ['required', ...EnrollmentDocuments::FILE_RULES],
            'contact_reviewed' => ['accepted'],
            ...EnrollmentContactProfile::rules($enrollment->alternate_guardian_dni !== null),
            'contact.student.birth_date' => ['required', 'date_format:Y-m-d', 'before_or_equal:today'],
            'contact.guardian.phone' => ['required', 'string', 'max:35'],
        ], [
            'contact.student.birth_date.required' => 'Completá la fecha de nacimiento del estudiante.',
            'contact.student.birth_date.before_or_equal' => 'La fecha de nacimiento no puede ser futura.',
            'contact.guardian.phone.required' => 'Completá el teléfono del tutor principal.',
            'contact_reviewed.accepted' => 'Confirmá que revisaste los datos antes de enviar la ficha.',
            'debt.max' => 'El Libre Deuda debe pesar como máximo 20 MB.',
        ]);

        $documents->submit($enrollment, $input['debt'], $input['contact'] ?? [], $catalog->submission('escuela', $request));

        return back()->with('notice', 'PRE INSCRIPCIÓN enviada.');
    }

    public function replaceDebt(Request $request, Enrollment $enrollment, EnrollmentDocuments $documents): RedirectResponse
    {
        Gate::authorize('update', $enrollment);
        $input = $request->validate(['debt' => ['required', ...EnrollmentDocuments::FILE_RULES]]);
        $documents->replaceDebt($enrollment, $input['debt']);

        return back()->with('notice', 'Libre Deuda actualizado. Secretaría revisará el nuevo archivo.');
    }

    public function payment(Request $request, Enrollment $enrollment, EducationCalendar $calendar, EnrollmentDocuments $documents): RedirectResponse
    {
        Gate::authorize('update', $enrollment);
        abort_unless($calendar->paymentOpen() || $enrollment->payment_review_status === Enrollment::PAYMENT_CORRECTION, 403);
        $input = $request->validate(['payment' => ['required', ...EnrollmentDocuments::FILE_RULES]], [
            'payment.max' => 'El comprobante debe pesar como máximo 20 MB.',
        ]);

        $documents->uploadPayment($enrollment, $input['payment']);

        return back()->with('notice', 'Comprobante de pago adjuntado.');
    }

    public function choose(Request $request, Enrollment $enrollment, EducationCalendar $calendar): RedirectResponse
    {
        Gate::authorize('update', $enrollment);
        abort_unless($calendar->paymentOpen(), 403);
        $input = $request->validate(['modality' => ['required', Rule::in(array_keys(Enrollment::MODALITIES))]]);
        $modality = $input['modality'];

        DB::transaction(function () use ($enrollment, $modality): void {
            $record = Enrollment::query()->lockForUpdate()->findOrFail($enrollment->id);
            Gate::authorize('update', $record);
            if (! $record->isFirstYear() || $record->submitted_at === null || $record->payment_path === null) {
                throw ValidationException::withMessages(['modality' => 'Completá la PRE INSCRIPCIÓN y subí el comprobante de pago para elegir.']);
            }

            if ($record->modality_chosen_at !== null) {
                if ($record->modality === $modality) {
                    return;
                }

                throw ValidationException::withMessages(['modality' => 'Ya tenés una modalidad confirmada.']);
            }

            $key = ['cycle' => $record->cycle, 'modality' => $modality];
            DB::table('modality_quotas')->insertOrIgnore($key);
            $reserved = DB::table('modality_quotas')->where($key)
                ->where('reserved', '<', Enrollment::CAPACITY)->increment('reserved');

            if ($reserved === 0) {
                throw ValidationException::withMessages(['modality' => 'Se agotaron los cupos de esa modalidad.']);
            }

            EnrollmentHistory::record($record, 'Modalidad reservada', ['reason' => Enrollment::MODALITIES[$modality]]);
            $record->forceFill(['modality' => $modality, 'modality_chosen_at' => now()])->save();
        }, attempts: 3);

        return back()->with('notice', 'Modalidad confirmada. Tu cupo está reservado.');
    }

    public function download(Enrollment $enrollment, string $kind): StreamedResponse
    {
        $document = $this->authorizedDocument($enrollment, $kind);

        return Storage::disk('local')->download($document['path'], $document['name']);
    }

    public function previewDocument(Enrollment $enrollment, string $kind): BinaryFileResponse
    {
        $document = $this->authorizedDocument($enrollment, $kind);
        $disk = Storage::disk('local');
        $path = $disk->path($document['path']);
        $mimeType = (new \finfo(FILEINFO_MIME_TYPE))->file($path);
        abort_unless(in_array($mimeType, ['application/pdf', 'image/jpeg', 'image/png'], true), 415);

        return response()->file($path, [
            'Content-Type' => $mimeType,
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
            'X-Frame-Options' => 'SAMEORIGIN',
            'Content-Security-Policy' => "frame-ancestors 'self'",
        ])->setContentDisposition(ResponseHeaderBag::DISPOSITION_INLINE, $document['name']);
    }

    /** @return array{path: string, name: string} */
    private function authorizedDocument(Enrollment $enrollment, string $kind): array
    {
        Gate::authorize('view', $enrollment);
        $path = $kind === 'debt' ? $enrollment->debt_path : $enrollment->payment_path;
        abort_unless($path && Storage::disk('local')->exists($path), 404);

        $base = $kind === 'debt' ? 'libre-deuda-2026' : 'comprobante-pago-2027';

        return ['path' => $path, 'name' => $base.'.'.pathinfo($path, PATHINFO_EXTENSION)];
    }
}
