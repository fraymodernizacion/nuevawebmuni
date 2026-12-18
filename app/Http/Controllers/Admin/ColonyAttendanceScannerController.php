<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ColonyRegistration;
use App\Models\ColonySeason;
use App\Services\ColonyOperations as Ops;
use App\Support\ColonyRegistrationData as Data;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ColonyAttendanceScannerController extends Controller
{
    public function index(): Response
    {
        Inertia::encryptHistory();

        $season = ColonySeason::current();
        $date = $this->today();

        return Inertia::render('colonies/attendance-scanner', [
            'date' => $date,
            'locations' => $this->venues(request()),
            'roster' => request()->user()->can('view-colony-roster'),
            'available' => $season->includesAttendanceDate($date),
        ]);
    }

    public function lookup(Request $request): JsonResponse
    {
        $date = $this->today();
        $registration = $this->registration($request, $date);

        return response()->json([
            'name' => $registration->data['child']['childName'] ?? 'Participante',
            'location' => config('colonies.locations')[$registration->location] ?? $registration->location,
            'scheduled' => Ops::scheduled($registration->assigned_days, $date),
            'otherVenue' => $request->filled('venue') && $request->input('venue') !== $registration->location,
            'days' => Data::dayLabel($registration->assigned_days),
            'present' => $registration->attendances()->whereDate('attended_on', $date)->exists(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $date = $this->today();
        $registration = $this->registration($request, $date);
        Ops::change($registration, function (ColonyRegistration $record) use ($date, $request): void {
            $this->check($record, $request);
            if (! $record->attendances()->whereDate('attended_on', $date)->exists()) {
                $record->recordAttendanceOn($date, $request->user()->id);
                Ops::log('Asistencia por escáner', $record, $date);
            }
        });

        return response()->json(['message' => 'Asistencia registrada.']);
    }

    private function registration(Request $request, string $date): ColonyRegistration
    {
        $input = $request->validate(['qr' => ['required', 'string', 'max:80'], 'venue' => ['nullable', Rule::in(array_keys($this->venues($request)))]]);
        $season = ColonySeason::current();
        if (! $season->includesAttendanceDate($date)) {
            throw ValidationException::withMessages(['qr' => 'Hoy no hay jornada de Colonias dentro de la temporada.']);
        }

        if (preg_match('/^[0-9]{7,8}$/D', $input['qr'])) {
            $registration = Ops::records()->where('child_key', Data::identityKey($input['qr']))->first();
            $this->check($registration, $request);

            return $registration;
        }

        if (! preg_match('/\ACOLONIAS:([0-9]{4}):([1-9][0-9]{0,18}):[A-Za-z0-9]{1,20}\z/', $input['qr'], $parts) || (int) $parts[1] !== $season->year) {
            throw ValidationException::withMessages(['qr' => 'El QR no corresponde a una credencial de esta temporada.']);
        }

        $id = filter_var($parts[2], FILTER_VALIDATE_INT);
        $registration = $id === false ? null : ColonyRegistration::query()->where('year', $season->year)->find($id);
        if ($registration === null || ! hash_equals($registration->attendanceQr(), $input['qr'])) {
            throw ValidationException::withMessages(['qr' => 'El QR no corresponde a una credencial de esta temporada.']);
        }

        $this->check($registration, $request);

        return $registration;
    }

    private function venues(Request $request): array
    {
        $user = $request->user();
        if ($user->hasAnyModulePermission(['colonies_management', 'colonies_attendance', 'colonies_teacher'])) {
            return config('colonies.locations');
        }

        return array_filter(config('colonies.locations'), fn (string $code): bool => $user->hasAnyModulePermission(['colonies_'.strtolower($code)]), ARRAY_FILTER_USE_KEY);
    }

    private function check(?ColonyRegistration $record, Request $request): void
    {
        if (! $record || $record->status !== 'confirmed' || ! isset($this->venues($request)[$record->location])) {
            throw ValidationException::withMessages(['qr' => 'No hay una inscripción habilitada para esta sede.']);
        }
    }

    private function today(): string
    {
        return Carbon::today(config('colonies.timezone'))->toDateString();
    }
}
