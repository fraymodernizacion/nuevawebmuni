<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\SaveWorkshopRequest;
use App\Models\Workshop;
use App\Models\WorkshopRegistration;
use App\Services\WorkshopCovers;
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
        $records = $workshop?->history()->where('season', $season)->orderBy('id')->paginate(30)->withQueryString();
        if ($records) {
            $history = DB::table('workshop_attendances')->whereIn('registration_id', $records->pluck('id'))->orderByDesc('attended_on')->get()->groupBy('registration_id');
            $records->through(fn (WorkshopRegistration $record): array => [
                'id' => $record->id,
                'cancelled' => $record->participant_key === null,
                'data' => Arr::except($record->data, ['original']),
                'dates' => $history->get($record->id, collect())->pluck('attended_on'),
            ]);
        }

        return Inertia::render('workshops/admin', [
            'workshops' => Workshop::query()->withCount('registrations')->orderBy('name')->get(),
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
