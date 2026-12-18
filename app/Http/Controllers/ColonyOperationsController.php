<?php

namespace App\Http\Controllers;

use App\Models\ColonyRegistration;
use App\Models\ColonySeason;
use App\Models\User;
use App\Services\ColonyOperations as Ops;
use App\Support\CitizenIdentity;
use App\Support\ColonyRegistrationData as Data;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Carbon\CarbonInterface;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class ColonyOperationsController extends Controller
{
    private function coordinates(User $user, string $venue): bool
    {
        return $user->can('manage-colonies') || $user->hasAnyModulePermission(['colonies_'.strtolower($venue)]);
    }

    public function index(Request $request): \Inertia\Response
    {
        Inertia::encryptHistory();
        $user = $request->user();
        $admin = $user->can('manage-colonies');
        $health = $admin || $user->hasAnyModulePermission(['colonies_health']);
        $all = $health || $user->can('teach-colonies');
        $season = ColonySeason::current();
        $date = Carbon::today(config('colonies.timezone'))->toDateString();
        $venues = [];
        foreach (config('colonies.locations') as $code => $name) {
            if (! $all && ! $this->coordinates($user, $code)) {
                continue;
            }
            $usage = Ops::usage($season, $code);
            $venues[$code] = ['name' => $name, 'capacity' => $season->capacity($code), 'used' => $usage, 'daily' => $season->venue_options[$code]['daily'] ?? false, 'hours' => $season->venue_options[$code]['hours'] ?? null, 'manage' => $this->coordinates($user, $code)];
        }
        $queue = [];
        $rows = ColonyRegistration::query()->where('year', $season->year)->whereIn('location', array_keys($venues))
            ->with('attendances')->orderBy('id')->get()->filter(fn (ColonyRegistration $r): bool => $r->status === 'confirmed' || $venues[$r->location]['manage'])
            ->map(function (ColonyRegistration $r) use ($season, $date, $health, $venues, &$queue): array {
                $child = $r->data['child'] ?? [];
                $family = $r->data['family'] ?? [];
                $manage = $venues[$r->location]['manage'];
                $notes = [];
                if ($health) {
                    foreach (Data::HEALTH_FIELDS as $flag => $key) {
                        if ($child[$flag] ?? false) {
                            $notes[$flag] = ($child[$key] ?? '') ?: 'Sin detalle';
                        }
                    }
                }
                $visits = $r->attendances->pluck('attended_on')->map(fn (CarbonInterface $day): string => $day->toDateString())->sortDesc()->values();
                $position = null;
                if ($r->status === 'waiting') {
                    $slots = Ops::slots($season, $r->location, $r->assigned_days);
                    $position = 1;
                    foreach ($queue[$r->location] ?? [] as $previous) {
                        if (array_intersect($slots, $previous)) {
                            $position++;
                        }
                    }
                    $queue[$r->location][] = $slots;
                }
                $age = $r->age;
                $band = $r->location === 'EVITA' ? ($age <= 7 ? '6–7' : ($age <= 9 ? '8–9' : '10–11')) : ($age <= 8 ? '6–8' : '9–11');

                return [
                    'id' => $r->id, 'name' => $child['childName'] ?? 'Participante', 'dni' => $child['childDni'] ?? '', 'age' => $age, 'locality' => $child['childNeighborhood'] ?? '',
                    'venue' => $r->location, 'days' => Data::dayLabel($r->assigned_days), 'code' => $r->assigned_days, 'status' => $r->status,
                    'position' => $position,
                    'scheduled' => $season->includesAttendanceDate($date) && Ops::scheduled($r->assigned_days, $date),
                    'visits' => $visits, 'team' => $r->team ?? $band.' años', 'teacher' => $r->teacher_id,
                    ...($manage || $health ? ['guardian' => $family['guardianName'] ?? '', 'phone' => $family['guardianPhone'] ?? '', 'emergency' => $family['emergencyName'] ?? '', 'emergencyPhone' => $family['emergencyPhone'] ?? ''] : []),
                    ...($health ? ['notes' => $notes, 'blood' => $child['bloodType'] ?? '', 'doctor' => $child['doctorName'] ?? '', 'doctorPhone' => $child['doctorPhone'] ?? ''] : []),
                ];
            })->values();
        $events = $admin ? DB::connection(config('colonies.connection'))->table('colony_events')->where('year', $season->year)->latest('id')->get() : collect();
        $actors = User::whereIn('id', $events->pluck('actor_id')->filter()->unique())->pluck('name', 'id');
        $teachers = User::where('active', true)->where('role', '!=', 'citizen')->get(['id', 'name', 'role', 'active', 'module_permissions'])->filter(fn (User $teacher): bool => $teacher->can('teach-colonies') && ! $teacher->isSuperAdmin())->pluck('name', 'id');

        return Inertia::render('colonies/operations', [
            'rows' => $rows, 'venues' => $venues, 'teachers' => $teachers, 'today' => $date, 'admin' => $admin, 'health' => $health, 'scan' => $user->can('scan-colony-attendance'), 'attendanceOpen' => $season->includesAttendanceDate($date),
            'weekdays' => Data::WEEKDAYS, 'events' => $events->map(fn (object $e): array => ['id' => $e->registration_id, 'actor' => $actors[$e->actor_id] ?? ($e->actor_id ? 'Usuario '.$e->actor_id : 'Portal'), 'action' => $e->action, 'details' => $e->details ? decrypt($e->details) : null, 'time' => Carbon::parse($e->created_at)->setTimezone(config('colonies.timezone'))->format('d/m/Y H:i')]),
        ]);
    }

    public function update(Request $request, ColonyRegistration $colonyRegistration): RedirectResponse
    {
        $data = $request->validate([
            'action' => ['required', Rule::in(['cancel', 'promote', 'move', 'group', 'restore'])],
            'reason' => ['required_if:action,cancel', 'nullable', 'string', 'max:250'],
            'venue' => ['required_if:action,move', Rule::in(array_keys(config('colonies.locations')))],
            'days' => ['required_if:action,move', 'string', Data::DAY_RULE],
            'team' => ['nullable', 'string', 'max:60'], 'teacher' => ['nullable', 'integer'],
            'ids' => ['sometimes', 'array', 'max:500'], 'ids.*' => ['integer', 'distinct'],
        ]);
        Ops::change($colonyRegistration, function (ColonyRegistration $r, ColonySeason $season) use ($data, $request): void {
            $user = $request->user();
            abort_unless($this->coordinates($user, $r->location), 403);
            switch ($data['action']) {
                case 'cancel':
                    $r->update(['status' => 'cancelled']);
                    Ops::log('Baja', $r, $data['reason']);
                    break;
                case 'restore':
                    abort_unless($user->can('manage-colonies'), 403);
                    Ops::place($r, $season, $r->location, $r->assigned_days);
                    break;
                case 'promote':
                    abort_unless($r->status === 'waiting', 409);
                    Ops::place($r, $season, $r->location, $r->assigned_days);
                    break;
                case 'move':
                    abort_unless($user->can('manage-colonies') && $r->status === 'confirmed', 403);
                    Ops::place($r, $season, $data['venue'], $data['days']);
                    break;
                case 'group':
                    $teacher = isset($data['teacher']) ? User::findOrFail($data['teacher']) : null;
                    abort_if($teacher && ! $teacher->can('teach-colonies'), 422);
                    $ids = $data['ids'] ?? [$r->id];
                    $members = Ops::records()->where('location', $r->location)->where('assigned_days', $r->assigned_days)->whereKey($ids)->lockForUpdate()->get();
                    abort_unless($members->count() === count($ids) && in_array($r->id, $ids), 422);
                    foreach ($members as $member) {
                        $member->update(['team' => $data['team'] ?? null, 'teacher_id' => $teacher?->id]);
                        Ops::log('Asignación de grupo', $member, ($member->team ?? 'Por edad').' · '.($teacher?->name ?? 'Sin profesor'));
                    }
            }
        }, $data['action'] === 'restore');

        return back();
    }

    private function owns(Request $request, ColonyRegistration $record): void
    {
        $tutor = CitizenIdentity::verifiedTutor($request);
        abort_unless($tutor && $record->year === config('colonies.year') && hash_equals((string) $record->guardian_key, Data::identityKey($tutor['dni'])), 403);
    }

    public function family(Request $request, ColonyRegistration $colonyRegistration): RedirectResponse
    {
        $this->owns($request, $colonyRegistration);
        $input = $request->validate(['action' => ['required', Rule::in(['cancel', 'contact'])], 'reason' => ['required_if:action,cancel', 'string', 'max:250'], 'emergencyDni' => ['nullable', 'digits_between:7,8'], 'emergencyRelation' => ['nullable', 'string', 'max:60'], 'emergencyName' => ['required_if:action,contact', 'string', 'max:120'], 'emergencyPhone' => ['required_if:action,contact', 'digits_between:7,15']]);
        Ops::change($colonyRegistration, function (ColonyRegistration $r) use ($input, $request): void {
            $this->owns($request, $r);
            if ($input['action'] === 'cancel') {
                $r->update(['status' => 'cancelled']);
                Ops::log('Baja por tutor', $r, $input['reason']);
            } else {
                $data = $r->data;
                $data['family']['emergencyPhone'] = $input['emergencyPhone'];
                if (($data['family']['emergencyName'] ?? null) !== $input['emergencyName']) {
                    if (empty($input['emergencyDni']) || empty($input['emergencyRelation'])) {
                        throw ValidationException::withMessages(['emergencyName' => 'Completá DNI y vínculo del nuevo contacto.']);
                    }
                    $data['family']['emergencyName'] = $input['emergencyName'];
                    $data['family']['emergencyDni'] = $input['emergencyDni'];
                    $data['family']['emergencyRelation'] = 'Otro';
                    $data['family']['emergencyRelationOther'] = $input['emergencyRelation'];
                }
                $r->update(['data' => $data]);
                Ops::log('Actualización de emergencia por tutor', $r);
            }
        });

        return to_route('colonies.index');
    }

    public function credential(Request $request, ColonyRegistration $colonyRegistration): Response
    {
        $r = $colonyRegistration;
        $this->owns($request, $r);
        abort_unless($r->status === 'confirmed', 404);
        $writer = new Writer(new ImageRenderer(new RendererStyle(300), new SvgImageBackEnd));
        $qr = base64_encode($writer->writeString($r->attendanceQr()));
        $venue = config('colonies.locations')[$r->location];
        $hours = ColonySeason::current()->venue_options[$r->location]['hours'] ?? '';
        $svg = '<svg xmlns="http://www.w3.org/2000/svg" width="460" height="490"><rect width="460" height="490" rx="24" fill="#103644"/><image x="80" y="120" height="300" width="300" href="data:image/svg+xml;base64,'.$qr.'"/>';
        foreach ([34 => 'Colonias de Verano · '.$r->year, 68 => $r->data['child']['childName'], 98 => $venue, 450 => Data::dayLabel($r->assigned_days), 475 => $hours] as $y => $text) {
            $svg .= '<text x="230" y="'.$y.'" fill="white" text-anchor="middle" font-family="sans-serif" font-size="'.min(20, 760 / max(1, mb_strlen((string) $text))).'">'.e($text).'</text>';
        }

        return response($svg.'</svg>', 200, ['Content-Type' => 'image/svg+xml', 'Content-Disposition' => 'attachment; filename="colonias-'.$r->id.'.svg"']);
    }
}
