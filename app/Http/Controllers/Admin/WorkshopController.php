<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\SaveWorkshopRequest;
use App\Models\Workshop;
use App\Models\WorkshopRegistration;
use App\Services\WorkshopCovers;
use App\Support\LocalDateTime;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class WorkshopController extends Controller
{
    public function __construct(private WorkshopCovers $covers) {}

    public function index(Request $request, ?Workshop $workshop = null): Response
    {
        $today = LocalDateTime::today()->format('Y-m-d');
        $records = $workshop?->registrations()->orderBy('id')->paginate(30);
        if ($records) {
            $history = DB::table('workshop_attendances')->whereIn('registration_id', $records->pluck('id'))->orderByDesc('attended_on')->get()->groupBy('registration_id');
            $records->through(fn (WorkshopRegistration $record): array => [
                'id' => $record->id,
                'data' => Arr::except($record->data, ['original']),
                'dates' => $history->get($record->id, collect())->pluck('attended_on'),
            ]);
        }

        return Inertia::render('workshops/admin', [
            'workshops' => Workshop::query()->withCount('registrations')->orderBy('name')->get(),
            'attendance' => $request->session()->get('workshopAttendance'),
            'selected' => $workshop?->id,
            'records' => $records,
            'today' => $today,
        ]);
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

    public function cancel(WorkshopRegistration $registration): RedirectResponse
    {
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
