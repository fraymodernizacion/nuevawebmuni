<?php

namespace App\Http\Controllers;

use App\Http\Requests\CreateEnrollmentRequest;
use App\Http\Requests\ReviewEnrollmentPaymentRequest;
use App\Http\Requests\UpdateEnrollmentRequest;
use App\Models\Enrollment;
use App\Services\EducationCalendar;
use App\Services\EnrollmentContactProfile;
use App\Services\EnrollmentDocuments;
use App\Services\EnrollmentEditor;
use App\Services\EnrollmentExport;
use App\Services\EnrollmentHistory;
use App\Services\EnrollmentOverview;
use App\Services\MunicipalMail;
use App\Services\ProcedureCatalog;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SecretaryController extends Controller
{
    public function index(Request $request, EducationCalendar $calendar, EnrollmentOverview $overview, ProcedureCatalog $catalog): Response|StreamedResponse
    {
        $selectedLevel = $request->input('level');
        $input = $request->validate([
            'dni' => ['nullable', 'digits_between:7,8'],
            'q' => ['nullable', 'string', 'max:120'],
            'status' => ['nullable', Rule::in(['submitted', 'pending', 'paid', Enrollment::PAYMENT_APPROVED, Enrollment::PAYMENT_CORRECTION])],
            'queue' => ['nullable', Rule::in(['payment', 'academic', 'documents', 'debt', 'corrections', 'pending'])],
            'division' => ['nullable', 'string', 'max:12'],
            'modality' => ['nullable', Rule::in(array_keys(Enrollment::MODALITIES))],
            'level' => ['nullable', 'required_with:grade', Rule::in(array_keys(Enrollment::GRADES))],
            'grade' => ['nullable', 'integer', Rule::in(is_string($selectedLevel) ? (Enrollment::GRADES[$selectedLevel] ?? []) : [])],
            'review' => ['nullable', 'boolean'],
            'export' => ['nullable', 'boolean'],
            'history' => ['nullable', 'boolean'],
        ]);
        $allowedLevels = $request->user()->educationLevelScope();
        $dni = $input['dni'] ?? null;
        $search = $input['q'] ?? null;
        $status = $input['status'] ?? null;
        $queue = $input['queue'] ?? null;
        $division = $input['division'] ?? null;
        $modality = $input['modality'] ?? null;
        $level = $input['level'] ?? null;
        abort_if($level !== null && ! $request->user()->canManageEducationLevel($level), 403);
        $grade = isset($input['grade']) ? (int) $input['grade'] : null;
        $hidePlacement = $level === 'secundario' && $grade === 1 && ! Enrollment::query()
            ->where('cycle', EducationCalendar::CYCLE)->where('level', $level)->where('grade', $grade)
            ->whereNotNull('modality_chosen_at')->exists();
        if ($hidePlacement) {
            $division = null;
            $modality = null;
        }
        $review = (bool) ($input['review'] ?? false);
        $preOpen = $calendar->preEnrollmentOpen();
        $paymentOpen = $calendar->paymentOpen();

        $roster = Enrollment::query()->where('cycle', EducationCalendar::CYCLE)->withinLevels($allowedLevels)
            ->when($dni, fn ($query) => $query->where('student_dni', $dni))
            ->when($search !== null, fn ($query) => $query->matchingRosterSearch($search))
            ->when($level !== null, fn ($query) => $query->where('level', $level))
            ->when($grade !== null, fn ($query) => $query->where('grade', $grade))
            ->when($division !== null, fn ($query) => $query->withVisiblePlacement()->where('division', $division))
            ->when($modality !== null, fn ($query) => $query->withVisiblePlacement()->where('modality', $modality));

        $needsCorrection = fn ($query) => $query->where('payment_review_status', Enrollment::PAYMENT_CORRECTION)->orWhere('debt_review_status', Enrollment::PAYMENT_CORRECTION);
        $unreviewed = fn ($query) => $query->whereNotNull('submitted_at')->whereNotNull('debt_path')->whereNull('debt_review_status');
        $queues = [
            'debt' => (clone $roster)->where($unreviewed)->count(),
            'corrections' => (clone $roster)->where($needsCorrection)->count(),
            'pending' => (clone $roster)->whereNull('submitted_at')->count(),
            'payment' => (clone $roster)->requiringPaymentReview()->count(),
            'academic' => (clone $roster)->requiringAcademicReview()->count(),
            'documents' => (clone $roster)->missingDocuments($paymentOpen)->count(),
        ];

        $filtered = $roster
            ->when($queue === 'debt', fn ($query) => $query->where($unreviewed))
            ->when($queue === 'corrections', fn ($query) => $query->where($needsCorrection))
            ->when($queue === 'pending', fn ($query) => $query->whereNull('submitted_at'))
            ->when($status === 'submitted', fn ($query) => $query->whereNotNull('submitted_at'))
            ->when($status === 'pending', fn ($query) => $query->whereNull('submitted_at'))
            ->when($status === 'paid', fn ($query) => $query->whereNotNull('payment_path'))
            ->when(in_array($status, [Enrollment::PAYMENT_APPROVED, Enrollment::PAYMENT_CORRECTION], true), fn ($query) => $query->where('payment_review_status', $status))
            ->when($review || $queue === 'academic', fn ($query) => $query->requiringAcademicReview())
            ->when($queue === 'payment', fn ($query) => $query->requiringPaymentReview())
            ->when($queue === 'documents', fn ($query) => $query->missingDocuments($paymentOpen))
            ->orderBy('student_name')->orderBy('id');
        if ($request->boolean('export')) {
            return app(EnrollmentExport::class)->download($filtered, $hidePlacement);
        }
        $enrollments = (clone $filtered)->paginate(20)->withQueryString();
        $events = DB::table('enrollment_history as h')->join('enrollments as e', 'e.id', '=', 'h.enrollment_id')
            ->select('h.*', 'e.student_name', 'e.reference')->orderByDesc('h.id');
        $history = $request->boolean('history') ? (clone $events)->whereIn('h.enrollment_id', (clone $filtered)->reorder()->select('id'))
            ->paginate(25, ['*'], 'activity')->withQueryString()->through(EnrollmentHistory::present(...)) : null;
        $byStudent = $events->whereIntegerInRaw('h.enrollment_id', $enrollments->getCollection()->modelKeys())->get()->groupBy('enrollment_id');

        $paymentReviews = DB::table('enrollment_payment_reviews')
            ->whereIntegerInRaw('enrollment_id', $enrollments->getCollection()->pluck('id')->all())
            ->orderByDesc('id')->get()->groupBy('enrollment_id');

        $enrollments->through(fn (Enrollment $enrollment): array => [
            ...$enrollment->portalData(),
            'studentDni' => $enrollment->student_dni,
            'source' => $enrollment->source,
            'guardianDni' => $enrollment->guardian_dni,
            'alternateGuardianDni' => $enrollment->alternate_guardian_dni,
            'division' => $enrollment->awaitingFirstYearPlacement() ? null : $enrollment->division,
            'modalityCode' => $enrollment->awaitingFirstYearPlacement() ? null : $enrollment->modality,
            'version' => $enrollment->editVersion(),
            'debtVersion' => $enrollment->debtDocumentVersion(),
            'history' => $byStudent->get($enrollment->id, collect())->map(EnrollmentHistory::present(...))->all(),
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
            'grades' => $allowedLevels === null ? Enrollment::GRADES : array_intersect_key(Enrollment::GRADES, array_flip($allowedLevels)),
            'restrictedLevels' => $allowedLevels !== null,
            'modalities' => Enrollment::MODALITIES,
            'preOpen' => $preOpen,
            'paymentOpen' => $paymentOpen,
            'procedureForm' => $preOpen ? $catalog->get('escuela')['form'] : null,
            'overview' => $overview->forCycle(EducationCalendar::CYCLE, $allowedLevels),
            'queues' => $queues,
            'history' => $history,
            'hidePlacement' => $hidePlacement,
            'divisions' => Enrollment::query()->withVisiblePlacement()->where('cycle', EducationCalendar::CYCLE)->withinLevels($allowedLevels)
                ->when($level, fn ($query) => $query->where('level', $level))
                ->when($grade, fn ($query) => $query->where('grade', $grade))
                ->whereNotNull('division')->where('division', '!=', '')->distinct()->orderBy('division')->pluck('division'),
            'filters' => [
                'dni' => $dni, 'q' => $search, 'status' => $status, 'level' => $level, 'grade' => $grade,
                'review' => $review, 'queue' => $queue, 'division' => $division, 'modality' => $modality,
            ],
            'notice' => $request->session()->get('notice'),
        ]);
    }

    public function checkDni(Request $request): JsonResponse
    {
        $input = $request->validate(['dni' => ['required', 'digits_between:7,8']]);

        return response()->json(['exists' => Enrollment::query()->where('cycle', EducationCalendar::CYCLE)->withinLevels($request->user()->educationLevelScope())->where('student_dni', $input['dni'])->exists()]);
    }

    public function printCourse(Request $request): Response
    {
        $level = $request->input('level');
        $input = $request->validate([
            'level' => ['required', Rule::in(array_keys(Enrollment::GRADES))],
            'grade' => ['required', 'integer', Rule::in(is_string($level) ? (Enrollment::GRADES[$level] ?? []) : [])],
        ]);

        abort_unless($request->user()->canManageEducationLevel($input['level']), 403);
        $division = $request->validate(['division' => ['nullable', 'string', 'max:12']])['division'] ?? null;

        return Inertia::render('education/print', [
            'cycle' => EducationCalendar::CYCLE,
            'course' => ['level' => $input['level'], 'grade' => (int) $input['grade']],
            'entries' => Enrollment::query()->where('cycle', EducationCalendar::CYCLE)
                ->where('level', $input['level'])->where('grade', $input['grade'])
                ->when($division !== null, fn ($query) => $query->withVisiblePlacement()->where('division', $division))->orderBy('division')->orderBy('student_name')->orderBy('id')->get()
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
            'division' => $enrollment->awaitingFirstYearPlacement() ? null : $enrollment->division,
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
        abort_unless($request->user()->canManageEducationLevel($input['level']), 403);
        $documents->create([
            ...$input,
            'portal_form' => $catalog->submission('escuela', $request, requirePublished: false),
        ], $input['guardian_dni'], 'presential');

        return back()->with('notice', 'PRE INSCRIPCIÓN presencial registrada.');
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
        abort_unless($request->user()->canManageEducationLevel($input['level']), 403);
        $continuingSecondary = $input['level'] === 'secundario' && (int) $input['grade'] > 1;
        if ($continuingSecondary && empty($input['modality'])) {
            throw ValidationException::withMessages(['modality' => 'Indicá la modalidad que cursó el alumno.']);
        }

        DB::transaction(function () use ($enrollment, $input, $continuingSecondary): void {
            $record = Enrollment::query()->lockForUpdate()->findOrFail($enrollment->id);
            Gate::authorize('manage', $record);
            if (! $record->hasAcademicReview()) {
                throw ValidationException::withMessages(['grade' => 'La ficha ya tiene una asignación válida.']);
            }

            if ($record->submitted_at !== null && ($record->level !== $input['level'] || $record->grade !== (int) $input['grade'])) {
                throw ValidationException::withMessages(['grade' => 'El curso de una ficha enviada se mantiene. Completá la modalidad de continuidad.']);
            }

            $before = $record->only(['level', 'grade', 'modality']);
            $record->fill([
                'level' => $input['level'],
                'grade' => $input['grade'],
                'modality' => $continuingSecondary ? $input['modality'] : null,
            ])->save();
            EnrollmentHistory::record($record, 'Asignación académica', ['changes' => collect($before)->map(fn ($value, $key) => [$value, $record->{$key}])->all()]);
            app(MunicipalMail::class)->school('asignacion', $record);
        }, attempts: 3);

        return back()->with('notice', 'Asignación académica actualizada.');
    }

    public function update(UpdateEnrollmentRequest $request, Enrollment $enrollment, EnrollmentEditor $editor): RedirectResponse
    {
        $input = $request->validated();
        abort_unless($request->user()->canManageEducationLevel($input['level'] ?? null), 403);
        $editor->update($enrollment, $input);

        return back()->with('notice', 'Ficha actualizada.');
    }

    public function note(Request $request, Enrollment $enrollment): RedirectResponse
    {
        abort_unless($enrollment->cycle === EducationCalendar::CYCLE, 404);
        $input = $request->validate(['note' => ['required', 'string', 'max:1500']]);
        DB::transaction(function () use ($enrollment, $input): void {
            $record = Enrollment::query()->lockForUpdate()->findOrFail($enrollment->id);
            Gate::authorize('manage', $record);
            EnrollmentHistory::record($record, 'Nota interna', ['reason' => $input['note']]);
        }, attempts: 3);

        return back()->with('notice', 'Nota interna guardada.');
    }

    public function reviewDocument(Request $request, Enrollment $enrollment, string $kind, EnrollmentDocuments $documents): RedirectResponse
    {
        abort_unless($enrollment->cycle === EducationCalendar::CYCLE, 404);
        $input = $request->validate([
            'version' => ['required', 'string', 'size:64'],
            'decision' => ['required', Rule::in($kind === 'debt' ? ['approved', 'correction_requested', 'remove'] : ['remove'])],
            'reason' => ['required_unless:decision,approved', 'nullable', 'string', 'max:500'],
            'confirm' => ['required_if:decision,remove', 'nullable', 'accepted_if:decision,remove'],
        ], ['reason.required_unless' => 'Indicá qué tiene que corregir el tutor.', 'confirm.required_if' => 'Confirmá la eliminación.']);
        $documents->reviewDocument($enrollment, $kind, $input['version'], $input['decision'], $input['reason'] ?? null);

        return back()->with('notice', $input['decision'] === 'approved' ? 'Libre Deuda aprobado.' : 'Se solicitó una nueva carga al tutor.');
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
