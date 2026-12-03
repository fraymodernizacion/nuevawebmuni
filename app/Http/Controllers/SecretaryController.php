<?php

namespace App\Http\Controllers;

use App\Http\Requests\CreateEnrollmentRequest;
use App\Models\Enrollment;
use App\Services\EducationCalendar;
use App\Services\EnrollmentContactProfile;
use App\Services\EnrollmentDocuments;
use App\Services\EnrollmentOverview;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class SecretaryController extends Controller
{
    public function index(Request $request, EducationCalendar $calendar, EnrollmentOverview $overview): Response
    {
        $selectedLevel = $request->input('level');
        $input = $request->validate([
            'dni' => ['nullable', 'digits_between:7,8'],
            'level' => ['nullable', 'required_with:grade', Rule::in(array_keys(Enrollment::GRADES))],
            'grade' => ['nullable', 'required_with:level', 'integer', Rule::in(is_string($selectedLevel) ? (Enrollment::GRADES[$selectedLevel] ?? []) : [])],
            'review' => ['nullable', 'boolean'],
        ]);
        $dni = $input['dni'] ?? null;
        $level = $input['level'] ?? null;
        $grade = isset($input['grade']) ? (int) $input['grade'] : null;
        $review = (bool) ($input['review'] ?? false);

        $enrollments = Enrollment::query()->where('cycle', EducationCalendar::CYCLE)
            ->when($dni, fn ($query) => $query->where('student_dni', $dni))
            ->when($level !== null && $grade !== null, fn ($query) => $query->where('level', $level)->where('grade', $grade))
            ->when($review, fn ($query) => $query->requiringAcademicReview())
            ->orderBy('student_name')->orderBy('id')->simplePaginate(20)->withQueryString()
            ->through(fn (Enrollment $enrollment): array => [
                ...$enrollment->portalData(),
                'studentDni' => $enrollment->student_dni,
                'source' => $enrollment->source,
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
            'preOpen' => $calendar->preEnrollmentOpen(),
            'overview' => $overview->forCycle(EducationCalendar::CYCLE),
            'filters' => ['dni' => $dni, 'level' => $level, 'grade' => $grade, 'review' => $review],
            'notice' => $request->session()->get('notice'),
        ]);
    }

    public function store(CreateEnrollmentRequest $request, EducationCalendar $calendar, EnrollmentDocuments $documents): RedirectResponse
    {
        abort_unless($calendar->preEnrollmentOpen(), 403);
        $input = $request->validated();
        $documents->create($input, $input['guardian_dni'], 'presential');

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
}
