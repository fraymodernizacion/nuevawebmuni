<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\EnrollWorkshopParticipantRequest;
use App\Http\Requests\SaveWorkshopRequest;
use App\Models\Workshop;
use App\Models\WorkshopRegistration;
use App\Services\WorkshopCovers;
use App\Services\WorkshopCredentials;
use App\Services\WorkshopEnrollment;
use App\Support\ColonyRegistrationData;
use App\Support\LocalDateTime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class WorkshopController extends Controller
{
    public function __construct(private WorkshopCovers $covers) {}

    public function index(Request $request, ?Workshop $workshop = null): Response
    {
        $today = LocalDateTime::today()->format('Y-m-d');
        $activeSeason = WorkshopRegistration::CURRENT_SEASON;
        $seasons = WorkshopRegistration::query()->distinct()->pluck('season')->push($activeSeason)->unique()->sortDesc()->values();
        $request->validate(['season' => ['sometimes', 'integer', Rule::in($seasons->all())]]);
        $season = $request->integer('season', $activeSeason);
        $formView = $season === $activeSeason && in_array($request->query('vista'), ['editar', 'inscribir'], true);
        $records = $formView ? null : $workshop?->history()->where('season', $season)->orderBy('id')->paginate(30)->withQueryString();
        if ($records) {
            $history = DB::table('workshop_attendances')->whereIn('registration_id', $records->pluck('id'))->orderByDesc('attended_on')->get()->groupBy('registration_id');
            $records->through(fn (WorkshopRegistration $record): array => [
                'id' => $record->id,
                'cancelled' => $record->participant_key === null,
                'administrative' => $record->responsible_key !== null,
                'data' => Arr::except($record->data, ['original', 'admin_recorded_by']),
                'dates' => $history->get($record->id, collect())->pluck('attended_on'),
            ]);
        }

        $workshops = Workshop::query()->withCount('registrations')->orderBy('name')->get();
        $seasonRegistrations = WorkshopRegistration::query()->where('season', $season);
        $byWorkshop = (clone $seasonRegistrations)
            ->toBase()
            ->selectRaw('workshop_id, COUNT(participant_key) as enrolled, COUNT(*) - COUNT(participant_key) as cancelled')
            ->groupBy('workshop_id')
            ->get()
            ->keyBy('workshop_id');
        $attendanceByWorkshop = DB::table('workshop_attendances')
            ->join('workshop_registrations', 'workshop_registrations.id', '=', 'workshop_attendances.registration_id')
            ->where('workshop_registrations.season', $season)
            ->selectRaw('workshop_registrations.workshop_id, COUNT(*) as total')
            ->groupBy('workshop_registrations.workshop_id')
            ->pluck('total', 'workshop_id');

        return Inertia::render('workshops/admin', [
            'workshops' => $workshops,
            'statistics' => [
                'workshops' => $season === $activeSeason ? $workshops->count() : $byWorkshop->count(),
                'enrolled' => (int) $byWorkshop->sum('enrolled'),
                'participants' => $seasonRegistrations->distinct()->count('participant_key'),
                'attendance' => (int) $attendanceByWorkshop->sum(),
                'cancelled' => (int) $byWorkshop->sum('cancelled'),
            ],
            'seasonData' => $workshops->mapWithKeys(fn (Workshop $item): array => [
                $item->id => [
                    'enrolled' => (int) ($byWorkshop->get($item->id)?->enrolled ?? 0),
                    'cancelled' => (int) ($byWorkshop->get($item->id)?->cancelled ?? 0),
                    'attendance' => (int) $attendanceByWorkshop->get($item->id, 0),
                ],
            ]),
            'enrolled' => $request->session()->get('workshopEnrolled'),
            'attendance' => $request->session()->get('workshopAttendance'),
            'season' => $season,
            'activeSeason' => $activeSeason,
            'seasons' => $seasons,
            'selected' => $workshop?->id,
            'records' => $records,
            'today' => $today,
        ]);
    }

    public function participant(Request $request): JsonResponse
    {
        $request->validate(['dni' => ['required', 'string', 'max:20']]);
        $request->merge(['dni' => ColonyRegistrationData::dni($request->string('dni')->toString())]);
        $input = $request->validate(['dni' => ['required', 'digits_between:7,8']]);
        $registrations = WorkshopRegistration::query()
            ->where('participant_key', WorkshopRegistration::participantKey($input['dni']))
            ->with('workshop:id,name,venue')
            ->orderByDesc('season')->orderByDesc('id')->get()
            ->map(fn (WorkshopRegistration $record): array => [
                'id' => $record->id,
                'season' => $record->season,
                'name' => $record->data['name'],
                'workshop' => $record->data['workshop_name'] ?? $record->workshop->name,
                'workshopId' => $record->workshop_id,
                'venue' => $record->workshop->venue,
            ]);

        return response()->json(['registrations' => $registrations]);
    }

    public function store(SaveWorkshopRequest $request): RedirectResponse
    {
        $workshop = DB::transaction(function () use ($request): Workshop {
            $workshop = Workshop::create($request->safe()->except(['cover', 'remove_cover']));
            $this->covers->update($workshop, $request->file('cover'), false);

            return $workshop;
        });

        return to_route('admin.workshops.index', $workshop);
    }

    public function update(SaveWorkshopRequest $request, Workshop $workshop): RedirectResponse
    {
        DB::transaction(function () use ($workshop, $request): void {
            $locked = Workshop::query()->lockForUpdate()->findOrFail($workshop->id);
            if ($request->filled('capacity') && $request->integer('capacity') !== $locked->capacity && $request->integer('capacity') < $locked->registrations()->count()) {
                throw ValidationException::withMessages(['capacity' => 'El cupo es menor que la cantidad de inscriptos.']);
            }
            $locked->update($request->safe()->except(['cover', 'remove_cover']));
            $this->covers->update($locked, $request->file('cover'), $request->boolean('remove_cover'));
        });

        return to_route('admin.workshops.index', $workshop);
    }

    public function enroll(EnrollWorkshopParticipantRequest $request, Workshop $workshop, WorkshopEnrollment $enrollment): RedirectResponse
    {
        $enrollment->registerByStaff($workshop, $request->user()->id, $request->validated());

        return to_route('admin.workshops.index', $workshop)->with('workshopEnrolled', $request->validated('name'));
    }

    public function visibility(Request $request, Workshop $workshop): RedirectResponse
    {
        $workshop->update($request->validate(['visible' => ['required', 'boolean']]));

        return back();
    }

    public function cancel(WorkshopRegistration $registration): RedirectResponse
    {
        abort_unless($registration->season === WorkshopRegistration::CURRENT_SEASON, 404);
        $registration->update(['participant_key' => null]);

        return back();
    }

    public function credential(WorkshopRegistration $registration, WorkshopCredentials $credentials): JsonResponse
    {
        abort_unless($registration->season === WorkshopRegistration::CURRENT_SEASON && $registration->participant_key !== null, 404);

        return response()->json([
            'name' => $registration->data['name'],
            'qr' => $credentials->forParticipant($registration->participant_key),
        ])->header('Cache-Control', 'private, no-store');
    }

    public function attendance(Request $request, Workshop $workshop): RedirectResponse
    {
        $input = $request->validate([
            'reference' => ['required_without:id', 'nullable', 'uuid'],
            'id' => ['required_without:reference', 'prohibits:reference', 'nullable', 'integer'],
        ]);
        $record = DB::transaction(function () use ($workshop, $input, $request): WorkshopRegistration {
            $query = $workshop->registrations();
            if (isset($input['reference'])) {
                $key = DB::table('workshop_credentials')->where('reference', $input['reference'])->value('participant_key');
                if ($key !== null) {
                    $query->where('participant_key', $key);
                } else {
                    $query->where('reference', $input['reference']);
                }
            } else {
                $query->whereKey($input['id']);
            }

            $record = $query->lockForUpdate()->first();
            if (! $record) {
                throw ValidationException::withMessages(['reference' => 'La credencial no corresponde a una inscripción activa en este taller.']);
            }
            DB::table('workshop_attendances')->upsert([[
                'registration_id' => $record->id,
                'attended_on' => LocalDateTime::today()->format('Y-m-d'),
                'recorded_by' => $request->user()->id,
            ]], ['registration_id', 'attended_on'], ['attended_on']);

            return $record;
        });

        return back()->with('workshopAttendance', $record->data['name']);
    }
}
