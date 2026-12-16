<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ColonyRegistration;
use App\Models\ColonySeason;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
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
            'present' => $registration->attendances()->whereDate('attended_on', $date)->exists(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $date = $this->today();
        $registration = $this->registration($request, $date);
        $registration->recordAttendanceOn($date, $request->user()->id);

        return response()->json(['message' => 'Asistencia registrada.']);
    }

    private function registration(Request $request, string $date): ColonyRegistration
    {
        $input = $request->validate(['qr' => ['required', 'string', 'max:80']]);
        $season = ColonySeason::current();
        if (! $season->includesAttendanceDate($date)) {
            throw ValidationException::withMessages(['qr' => 'Hoy no hay jornada de Colonias dentro de la temporada.']);
        }

        if (! preg_match('/\ACOLONIAS:([0-9]{4}):([1-9][0-9]{0,18}):[A-Za-z0-9]{1,20}\z/', $input['qr'], $parts) || (int) $parts[1] !== $season->year) {
            throw ValidationException::withMessages(['qr' => 'El QR no corresponde a una credencial de esta temporada.']);
        }

        $id = filter_var($parts[2], FILTER_VALIDATE_INT);
        $registration = $id === false ? null : ColonyRegistration::query()->where('year', $season->year)->find($id);
        if ($registration === null || ! hash_equals($registration->attendanceQr(), $input['qr'])) {
            throw ValidationException::withMessages(['qr' => 'El QR no corresponde a una credencial de esta temporada.']);
        }

        return $registration;
    }

    private function today(): string
    {
        return Carbon::today(config('colonies.timezone'))->toDateString();
    }
}
