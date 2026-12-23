<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Workshop;
use App\Models\WorkshopRegistration;
use App\Support\AttendanceNameSearch;
use App\Support\ColonyRegistrationData;
use App\Support\LocalDateTime;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class WorkshopAttendanceController extends Controller
{
    public function index(Request $request, ?Workshop $workshop = null): Response
    {
        $workshops = Workshop::query()->whereHas('registrations')->orderBy('name')->get(['id', 'name', 'venue', 'schedule']);
        $workshop ??= $workshops->count() === 1 ? $workshops->first() : null;

        return Inertia::render('workshops/attendance', [
            'date' => $this->today(),
            'workshops' => $workshops,
            'selected' => $workshops->firstWhere('id', $workshop?->id)?->id,
            'management' => $request->user()->can('manage-workshops'),
            'colony' => $request->user()->can('scan-colony-attendance'),
        ]);
    }

    public function search(Request $request, Workshop $workshop): JsonResponse
    {
        $input = $request->validate(['name' => ['required', 'string', 'min:2', 'max:80']]);
        $participants = $workshop->registrations()->select(['id', 'data'])->lazyById()
            ->map(fn (WorkshopRegistration $record): array => [
                'id' => $record->id,
                'name' => $record->data['name'],
                'detail' => AttendanceNameSearch::documentHint($record->data['dni'] ?? null),
            ]);

        return response()->json(AttendanceNameSearch::find($participants, $input['name']));
    }

    public function lookup(Request $request, Workshop $workshop): JsonResponse
    {
        $date = $this->today();
        $query = $this->registrationQuery($request, $workshop, $date);
        $record = $this->findRegistration($query);

        return response()->json([
            'id' => $record->id,
            'name' => $record->data['name'],
            'present' => $this->attendance($record, $date)->exists(),
        ]);
    }

    public function store(Request $request, Workshop $workshop): JsonResponse|RedirectResponse
    {
        $date = $this->today();
        $query = $this->registrationQuery($request, $workshop, $date);
        [$record, $alreadyPresent] = DB::transaction(function () use ($query, $date, $request): array {
            $query->lockForUpdate();
            $record = $this->findRegistration($query);
            $alreadyPresent = $this->attendance($record, $date)->exists();
            if (! $alreadyPresent) {
                DB::table('workshop_attendances')->upsert([[
                    'registration_id' => $record->id,
                    'attended_on' => $date,
                    'recorded_by' => $request->user()->id,
                ]], ['registration_id', 'attended_on'], ['attended_on']);
            }

            return [$record, $alreadyPresent];
        });

        if ($request->expectsJson()) {
            return response()->json(['message' => $alreadyPresent ? 'Ya está presente hoy.' : 'Presente registrado.']);
        }

        return back()->with('workshopAttendance', $record->data['name']);
    }

    /** @return HasMany<WorkshopRegistration, Workshop> */
    private function registrationQuery(Request $request, Workshop $workshop, string $date): HasMany
    {
        $input = $request->validate([
            'qr' => ['required_without_all:id,reference', 'prohibits:id,reference', 'nullable', 'string', 'max:80'],
            'reference' => ['nullable', 'uuid'],
            'id' => ['nullable', 'integer', 'prohibits:reference'],
            'expectedDate' => ['sometimes', Rule::in([$date])],
        ], ['expectedDate.in' => 'Cambió la fecha. Actualizá la pantalla y volvé a buscar.']);
        $query = $workshop->registrations();

        if (isset($input['id'])) {
            return $query->whereKey($input['id']);
        }

        $code = $input['reference'] ?? $input['qr'];
        $dni = ColonyRegistrationData::dni($code);
        if (preg_match('/^[0-9]{7,8}$/D', $dni)) {
            return $query->where('participant_key', WorkshopRegistration::participantKey($dni));
        }

        if (! Str::isUuid($code)) {
            throw ValidationException::withMessages(['qr' => 'Usá un QR de Talleres o ingresá un DNI de 7 u 8 números.']);
        }

        $key = DB::table('workshop_credentials')->where('reference', $code)->value('participant_key');

        return $key === null ? $query->where('reference', $code) : $query->where('participant_key', $key);
    }

    /** @param HasMany<WorkshopRegistration, Workshop> $query */
    private function findRegistration(HasMany $query): WorkshopRegistration
    {
        return $query->first() ?? throw ValidationException::withMessages(['reference' => 'No encontramos una inscripción activa en este taller.']);
    }

    private function attendance(WorkshopRegistration $record, string $date): Builder
    {
        return DB::table('workshop_attendances')->where('registration_id', $record->id)->where('attended_on', $date);
    }

    private function today(): string
    {
        return LocalDateTime::today()->format('Y-m-d');
    }
}
