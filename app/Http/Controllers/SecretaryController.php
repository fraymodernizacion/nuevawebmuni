<?php

namespace App\Http\Controllers;

use App\Http\Requests\CreateEnrollmentRequest;
use App\Http\Requests\ReviewEnrollmentPaymentRequest;
use App\Models\Enrollment;
use App\Services\EducationCalendar;
use App\Services\EnrollmentContactProfile;
use App\Services\EnrollmentDocuments;
use App\Services\EnrollmentOverview;
use App\Services\ProcedureCatalog;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class SecretaryController extends Controller
{
    public function index(Request $request, EducationCalendar $calendar, EnrollmentOverview $overview, ProcedureCatalog $catalog): Response
    {
        $selectedLevel = $request->input('level');
        $input = $request->validate([
            'dni' => ['nullable', 'digits_between:7,8'],
            'q' => ['nullable', 'string', 'max:120'],
            'status' => ['nullable', Rule::in(['submitted', 'pending', 'paid', Enrollment::PAYMENT_APPROVED, Enrollment::PAYMENT_CORRECTION])],
            'queue' => ['nullable', Rule::in(['payment', 'academic', 'documents'])],
            'division' => ['nullable', 'string', 'max:12'],
            'modality' => ['nullable', Rule::in(array_keys(Enrollment::MODALITIES))],
            'level' => ['nullable', 'required_with:grade', Rule::in(array_keys(Enrollment::GRADES))],
            'grade' => ['nullable', 'required_with:level', 'integer', Rule::in(is_string($selectedLevel) ? (Enrollment::GRADES[$selectedLevel] ?? []) : [])],
            'review' => ['nullable', 'boolean'],
        ]);
        $dni = $input['dni'] ?? null;
        $search = $input['q'] ?? null;
        $status = $input['status'] ?? null;
        $queue = $input['queue'] ?? null;
        $division = $input['division'] ?? null;
        $modality = $input['modality'] ?? null;
        $level = $input['level'] ?? null;
        $grade = isset($input['grade']) ? (int) $input['grade'] : null;
        $review = (bool) ($input['review'] ?? false);
        $preOpen = $calendar->preEnrollmentOpen();
        $paymentOpen = $calendar->paymentOpen();

        $roster = Enrollment::query()->where('cycle', EducationCalendar::CYCLE)
            ->when($dni, fn ($query) => $query->where('student_dni', $dni))
            ->when($search !== null, fn ($query) => $query->matchingRosterSearch($search))
            ->when($level !== null && $grade !== null, fn ($query) => $query->where('level', $level)->where('grade', $grade))
            ->when($division !== null, fn ($query) => $query->where('division', $division))
            ->when($modality !== null, fn ($query) => $query->where('modality', $modality));

        $queues = [
            'payment' => (clone $roster)->requiringPaymentReview()->count(),
            'academic' => (clone $roster)->requiringAcademicReview()->count(),
            'documents' => (clone $roster)->missingDocuments($paymentOpen)->count(),
        ];

        $enrollments = $roster
            ->when($status === 'submitted', fn ($query) => $query->whereNotNull('submitted_at'))
            ->when($status === 'pending', fn ($query) => $query->whereNull('submitted_at'))
            ->when($status === 'paid', fn ($query) => $query->whereNotNull('payment_path'))
            ->when(in_array($status, [Enrollment::PAYMENT_APPROVED, Enrollment::PAYMENT_CORRECTION], true), fn ($query) => $query->where('payment_review_status', $status))
            ->when($review || $queue === 'academic', fn ($query) => $query->requiringAcademicReview())
            ->when($queue === 'payment', fn ($query) => $query->requiringPaymentReview())
            ->when($queue === 'documents', fn ($query) => $query->missingDocuments($paymentOpen))
            ->orderBy('student_name')->orderBy('id')->simplePaginate(20)->withQueryString();

        $paymentReviews = DB::table('enrollment_payment_reviews')
            ->whereIntegerInRaw('enrollment_id', $enrollments->getCollection()->pluck('id')->all())
            ->orderByDesc('id')->get()->groupBy('enrollment_id');

        $enrollments->through(fn (Enrollment $enrollment): array => [
            ...$enrollment->portalData(),
            'studentDni' => $enrollment->student_dni,
            'source' => $enrollment->source,
            'hasDebtDocument' => $enrollment->debt_path !== null,
            'paymentVersion' => $enrollment->paymentDocumentVersion(),
            'paymentReviews' => $paymentReviews->get($enrollment->id, collect())->map(fn (object $audit): array => [
                'id' => (int) $audit->id,
                'decision' => $audit->decision,
                'reason' => $audit->reason,
                'reviewer' => $audit->reviewer_name,
                'date' => CarbonImmutable::parse($audit->reviewed_at)->timezone(EducationCalendar::TIMEZONE)->format('d/m/Y H:i'),
            ])->all(),
            'contactProfile' => EnrollmentContactProfile::current($enrollment),
            'portalForm' => $enrollment->portal_form,
            'contactReviewStatus' => match (true) {
                $enrollment->contact_reviewed_at !== null => 'reviewed',
                $enrollment->source === 'roster' => 'pending',
                default => null,
            },
            'contactChanges' => $enrollment->contact_changes ?? [],
        ]);

        return Inertia::render('education/secretary', [
            'enrollments' => $enrollments,
            'grades' => Enrollment::GRADES,
            'modalities' => Enrollment::MODALITIES,
            'preOpen' => $preOpen,
            'paymentOpen' => $paymentOpen,
            'procedureForm' => $preOpen ? $catalog->get('escuela')['form'] : null,
            'overview' => $overview->forCycle(EducationCalendar::CYCLE),
            'queues' => $queues,
            'divisions' => Enrollment::query()->where('cycle', EducationCalendar::CYCLE)
                ->whereNotNull('division')->where('division', '!=', '')->distinct()->orderBy('division')->pluck('division'),
            'filters' => [
                'dni' => $dni, 'q' => $search, 'status' => $status, 'level' => $level, 'grade' => $grade,
                'review' => $review, 'queue' => $queue, 'division' => $division, 'modality' => $modality,
            ],
            'notice' => $request->session()->get('notice'),
        ]);
    }

    public function printCourse(Request $request): Response
    {
        $level = $request->input('level');
        $input = $request->validate([
            'level' => ['required', Rule::in(array_keys(Enrollment::GRADES))],
            'grade' => ['required', 'integer', Rule::in(is_string($level) ? (Enrollment::GRADES[$level] ?? []) : [])],
        ]);

        return Inertia::render('education/print', [
            'cycle' => EducationCalendar::CYCLE,
            'course' => ['level' => $input['level'], 'grade' => (int) $input['grade']],
            'entries' => Enrollment::query()->where('cycle', EducationCalendar::CYCLE)
                ->where('level', $input['level'])->where('grade', $input['grade'])
                ->orderBy('division')->orderBy('student_name')->orderBy('id')->get()
                ->map($this->printData(...)),
        ]);
    }

    public function printStudent(Enrollment $enrollment): Response
    {
        abort_unless($enrollment->cycle === EducationCalendar::CYCLE, 404);

        return Inertia::render('education/print', [
            'cycle' => EducationCalendar::CYCLE,
            'course' => null,
            'entries' => [$this->printData($enrollment)],
        ]);
    }

    /** @return array<string, mixed> */
    private function printData(Enrollment $enrollment): array
    {
        return [
            ...$enrollment->portalData(),
            'division' => $enrollment->division,
            'studentDni' => $enrollment->student_dni,
            'guardianDni' => $enrollment->guardian_dni,
            'alternateGuardianDni' => $enrollment->alternate_guardian_dni,
            'contactProfile' => EnrollmentContactProfile::current($enrollment),
            'portalForm' => $enrollment->portal_form,
            'source' => $enrollment->source,
            'priorReference' => $enrollment->prior_reference,
            'hasDebtDocument' => $enrollment->debt_path !== null,
            'submittedAt' => $enrollment->submitted_at?->timezone(EducationCalendar::TIMEZONE)->format('d/m/Y H:i'),
            'contactReviewedAt' => $enrollment->contact_reviewed_at?->timezone(EducationCalendar::TIMEZONE)->format('d/m/Y H:i'),
            'modalityChosenAt' => $enrollment->modality_chosen_at?->timezone(EducationCalendar::TIMEZONE)->format('d/m/Y H:i'),
        ];
    }

    public function store(CreateEnrollmentRequest $request, EducationCalendar $calendar, EnrollmentDocuments $documents, ProcedureCatalog $catalog): RedirectResponse
    {
        abort_unless($calendar->preEnrollmentOpen(), 403);
        $input = $request->validated();
        $documents->create([
            ...$input,
            'portal_form' => $catalog->submission('escuela', $request, requirePublished: false),
        ], $input['guardian_dni'], 'presential');

        return back()->with('notice', 'Preinscripción presencial registrada.');
    }

    public function assign(Request $request, Enrollment $enrollment): RedirectResponse
    {
        abort_unless($enrollment->cycle === EducationCalendar::CYCLE, 403);
        $level = $request->input('level');
        $input = $request->validate([
            'level' => ['required', Rule::in(array_keys(Enrollment::GRADES))],
            'grade' => ['required', 'integer', Rule::in(is_string($level) ? (Enrollment::GRADES[$level] ?? []) : [])],
            'modality' => ['nullable', Rule::in(array_keys(Enrollment::MODALITIES))],
        ]);
        $continuingSecondary = $input['level'] === 'secundario' && (int) $input['grade'] > 1;
        if ($continuingSecondary && empty($input['modality'])) {
            throw ValidationException::withMessages(['modality' => 'Indicá la modalidad que cursó el alumno.']);
        }

        DB::transaction(function () use ($enrollment, $input, $continuingSecondary): void {
            $record = Enrollment::query()->lockForUpdate()->findOrFail($enrollment->id);
            if (! $record->hasAcademicReview()) {
                throw ValidationException::withMessages(['grade' => 'La ficha ya tiene una asignación válida.']);
            }

            if ($record->submitted_at !== null && ($record->level !== $input['level'] || $record->grade !== (int) $input['grade'])) {
                throw ValidationException::withMessages(['grade' => 'El curso de una ficha enviada se mantiene. Completá la modalidad de continuidad.']);
            }

            $record->fill([
                'level' => $input['level'],
                'grade' => $input['grade'],
                'modality' => $continuingSecondary ? $input['modality'] : null,
            ])->save();
        }, attempts: 3);

        return back()->with('notice', 'Asignación académica actualizada.');
    }

    public function reviewPayment(ReviewEnrollmentPaymentRequest $request, Enrollment $enrollment, EnrollmentDocuments $documents): RedirectResponse
    {
        abort_unless($enrollment->cycle === EducationCalendar::CYCLE, 404);
        $input = $request->validated();
        $documents->reviewPayment($enrollment, $request->user(), $input['payment_version'], $input['decision'], $input['reason'] ?? null);

        return back()->with('notice', $input['decision'] === Enrollment::PAYMENT_APPROVED
            ? 'Comprobante de pago aprobado.'
            : 'Se solicitó una corrección del comprobante.');
    }
}
