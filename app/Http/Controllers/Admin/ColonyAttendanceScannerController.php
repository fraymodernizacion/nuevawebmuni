<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ColonyRegistration;
use App\Services\ColonyOperations as Ops;
use App\Support\AttendanceNameSearch;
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
    public function index(Request $request): Response
    {
        Inertia::encryptHistory();

        return Inertia::render('colonies/attendance-scanner', [
            'date' => $this->today(),
            'locations' => $this->venues($request),
            'roster' => $request->user()->can('view-colony-roster'),
            'workshops' => $request->user()->can('scan-workshop-attendance'),
        ]);
    }

    public function search(Request $request): JsonResponse
    {
        $input = $request->validate(['name' => ['required', 'string', 'min:2', 'max:80']]);
        $venues = $this->venues($request);
        $participants = Ops::records()->whereIn('location', array_keys($venues))->select(['id', 'location', 'data'])->lazyById()
            ->map(fn (ColonyRegistration $record): array => [
                'id' => $record->id,
                'name' => $record->data['child']['childName'] ?? 'Participante',
                'detail' => implode(' · ', array_filter([
                    $venues[$record->location],
                    AttendanceNameSearch::documentHint($record->data['child']['childDni'] ?? null),
                ])),
            ]);

        return response()->json(AttendanceNameSearch::find($participants, $input['name']));
    }

    public function lookup(Request $request): JsonResponse
    {
        $date = $this->today();
        $registration = $this->registration($request, $date);

        return response()->json([
            'id' => $registration->id,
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
        $alreadyPresent = $registration->getConnection()->transaction(function () use ($registration, $date, $request): bool {
            $record = Ops::records()->lockForUpdate()->find($registration->id);
            $this->check($record, $request);
            if ($record->attendances()->whereDate('attended_on', $date)->exists()) {
                return true;
            }
            $record->recordAttendanceOn($date, $request->user()->id);
            Ops::log('Asistencia por escáner', $record, $date);

            return false;
        }, 3);

        return response()->json(['message' => $alreadyPresent ? 'Ya está presente hoy.' : 'Asistencia registrada.']);
    }

    private function registration(Request $request, string $date): ColonyRegistration
    {
        $input = $request->validate([
            'qr' => ['required_without:id', 'nullable', 'string', 'max:80'],
            'id' => ['nullable', 'integer', 'prohibits:qr'],
            'venue' => ['nullable', Rule::in(array_keys($this->venues($request)))],
            'expectedDate' => ['sometimes', Rule::in([$date])],
        ], ['expectedDate.in' => 'Cambió la fecha. Actualizá la pantalla y volvé a buscar.']);
        if (isset($input['id'])) {
            $registration = Ops::records()->find($input['id']);
            $this->check($registration, $request);

            return $registration;
        }

        $dni = Data::dni($input['qr']);
        if (preg_match('/^[0-9]{7,8}$/D', $dni)) {
            $registration = Ops::records()->where('child_key', Data::identityKey($dni))->first();
            $this->check($registration, $request);

            return $registration;
        }

        $year = config('colonies.year');
        if (! preg_match('/\ACOLONIAS:([0-9]{4}):([1-9][0-9]{0,18}):[A-Za-z0-9]{1,20}\z/', $input['qr'], $parts) || (int) $parts[1] !== $year) {
            throw ValidationException::withMessages(['qr' => 'Usá un QR de Colonias de esta temporada o ingresá un DNI de 7 u 8 números.']);
        }

        $id = filter_var($parts[2], FILTER_VALIDATE_INT);
        $registration = $id === false ? null : ColonyRegistration::query()->where('year', $year)->find($id);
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
