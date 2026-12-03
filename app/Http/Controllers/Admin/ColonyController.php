<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreColonyRegistrationRequest;
use App\Models\ColonyAttendance;
use App\Models\ColonyRegistration;
use App\Models\ColonySeason;
use App\Services\ColonyEnrollment;
use App\Support\ColonyRegistrationData;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ColonyController extends Controller
{
    public function index(): Response
    {
        Inertia::encryptHistory();

        return Inertia::render('colonies/admin', [
            'season' => $this->season(),
            'locations' => config('colonies.locations'),
            'days' => ColonyRegistrationData::DAYS,
            'today' => Carbon::today(config('colonies.timezone'))->toDateString(),
            'records' => $this->records(),
        ]);
    }

    public function settings(Request $request): RedirectResponse
    {
        $input = $request->validate([
            'enabled' => ['required', 'boolean'],
            'registration_opens' => ['required_if:enabled,true', 'nullable', 'date_format:Y-m-d', 'before_or_equal:starts_on'],
            'registration_closes' => ['required_if:enabled,true', 'nullable', 'date_format:Y-m-d', 'after_or_equal:registration_opens', 'before_or_equal:ends_on'],
            'starts_on' => ['required_if:enabled,true', 'nullable', 'date_format:Y-m-d'],
            'ends_on' => ['required_if:enabled,true', 'nullable', 'date_format:Y-m-d', 'after_or_equal:starts_on'],
            'evita_capacity' => ['required', 'integer', 'min:0', 'max:10000'],
            'campo_capacity' => ['required', 'integer', 'min:0', 'max:10000'],
        ]);

        DB::connection(config('colonies.connection'))->transaction(function () use ($input): void {
            $season = ColonySeason::query()->firstOrCreate(['year' => config('colonies.year')]);
            $season = ColonySeason::query()->whereKey($season->getKey())->lockForUpdate()->firstOrFail();

            $newStart = $input['starts_on'] ?? null;
            if ($season->starts_on && $newStart !== $season->starts_on->toDateString()) {
                $registrations = ColonyRegistration::query()->where('year', $season->year);
                if (! $newStart && $registrations->exists()) {
                    throw ValidationException::withMessages(['starts_on' => 'Ingresá una fecha para calcular la edad de las inscripciones registradas.']);
                }

                if ($newStart) {
                    $registrations->eachById(function (ColonyRegistration $registration) use ($newStart): void {
                        $registration->update(['age' => ColonyRegistrationData::ageOn($registration->data['child']['childDob'], $newStart)]);
                    });
                }
            }
            $season->update($input);
        }, attempts: 3);

        Inertia::flash('colonyStatus', 'Temporada actualizada.');

        return back();
    }

    public function create(): Response
    {
        return $this->form();
    }

    public function edit(ColonyRegistration $colonyRegistration): Response
    {
        $this->ensureCurrent($colonyRegistration);

        return $this->form($colonyRegistration);
    }

    public function store(StoreColonyRegistrationRequest $request, ColonyEnrollment $enrollment): RedirectResponse
    {
        $enrollment->save($request->validated(), staff: true);
        Inertia::flash('colonyStatus', 'Inscripción registrada.');

        return to_route('admin.colonies.index');
    }

    public function update(StoreColonyRegistrationRequest $request, ColonyRegistration $colonyRegistration, ColonyEnrollment $enrollment): RedirectResponse
    {
        $this->ensureCurrent($colonyRegistration);
        $enrollment->save($request->validated(), staff: true, existing: $colonyRegistration);
        Inertia::flash('colonyStatus', 'Inscripción actualizada.');

        return to_route('admin.colonies.index');
    }

    public function assign(Request $request, ColonyRegistration $colonyRegistration): RedirectResponse
    {
        $this->ensureCurrent($colonyRegistration);
        $input = $request->validate(['days' => ['present', 'nullable', Rule::in(array_keys(ColonyRegistrationData::DAYS))]]);
        $colonyRegistration->update(['assigned_days' => $input['days']]);

        return back();
    }

    public function attendance(Request $request, ColonyRegistration $colonyRegistration): RedirectResponse
    {
        $this->ensureCurrent($colonyRegistration);
        $season = ColonySeason::current();
        $input = $request->validate([
            'date' => ['required', 'date_format:Y-m-d', 'before_or_equal:'.Carbon::today(config('colonies.timezone'))->toDateString()],
            'present' => ['required', 'boolean'],
        ]);

        if (! $season->starts_on || ! $season->ends_on || $input['date'] < $season->starts_on->toDateString() || $input['date'] > $season->ends_on->toDateString()) {
            throw ValidationException::withMessages(['date' => 'Elegí una fecha dentro de la temporada.']);
        }

        if ($input['present']) {
            $colonyRegistration->attendances()->upsert(
                [['attended_on' => $input['date'], 'recorded_by' => $request->user()->id, 'location' => $colonyRegistration->location]],
                ['colony_registration_id', 'attended_on'],
                ['updated_at'],
            );
        } else {
            $colonyRegistration->attendances()->whereDate('attended_on', $input['date'])->delete();
        }

        return back();
    }

    public function export(Request $request): StreamedResponse
    {
        [$filters, $records] = $this->reportRows($request);

        return response()->streamDownload(function () use ($records, $filters): void {
            $stream = fopen('php://output', 'w');
            fwrite($stream, "\xEF\xBB\xBF");
            $headers = match (true) {
                isset($filters['date']) => ['Nombre', 'DNI', 'Sede', 'Fecha', 'Hora de registro'],
                isset($filters['attendance_frequency']) => ['Nombre', 'DNI', 'Sede', 'Jornada', 'Asistencias'],
                default => ['Nombre', 'DNI', 'Edad', 'Sede', 'Localidad', 'Jornada', 'Género', 'Domicilio', 'Tutor', 'Teléfono', 'Contacto de emergencia', 'Tel. emergencia', 'Grupo sanguíneo', 'Línea Fray', 'Atención especial', 'Asistencias'],
            };
            fputcsv($stream, $headers, ',', '"', '');
            foreach ($records as $row) {
                $location = config('colonies.locations')[$row['location']];
                $day = ColonyRegistrationData::DAYS[$row['days']] ?? '';
                $values = match (true) {
                    isset($filters['date']) => [$row['name'], $row['dni'], $location, $filters['date'], $row['attendanceTimes'][$filters['date']] ?? ''],
                    isset($filters['attendance_frequency']) => [$row['name'], $row['dni'], $location, $day, count($row['attendance'])],
                    default => [$row['name'], $row['dni'], $row['age'], $location, $row['locality'], $day,
                        $row['gender'], $row['address'], $row['guardian'], $row['phone'], $row['emergency'], $row['emergencyPhone'], $row['blood_type'],
                        $row['transport'] ? 'Sí' : 'No', implode(' / ', $row['medical']), count($row['attendance'])],
                };
                fputcsv($stream, array_map($this->csvCell(...), $values), ',', '"', '');
            }
            fclose($stream);
        }, 'colonias-'.config('colonies.year').'.csv');
    }

    public function credentials(Request $request): Response
    {
        Inertia::encryptHistory();
        [, $rows] = $this->reportRows($request);
        $writer = $this->qrWriter();

        return Inertia::render('colonies/credentials', [
            'year' => config('colonies.year'),
            'locations' => config('colonies.locations'),
            'records' => $rows->map(fn (array $row): array => [
                ...Arr::only($row, ['id', 'name', 'dni', 'age', 'location', 'days', 'blood_type', 'transport', 'guardian', 'phone', 'emergency', 'emergencyPhone']),
                'special' => $row['medical'] !== [],
                'qr' => 'data:image/svg+xml;base64,'.base64_encode($writer->writeString($row['qr'])),
            ])->values(),
        ]);
    }

    /** @return array{array<string, mixed>, Collection<int, array<string, mixed>>} */
    private function reportRows(Request $request): array
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:180'],
            'location' => ['nullable', Rule::in(array_keys(config('colonies.locations')))],
            'locality' => ['nullable', 'string', 'max:180'],
            'days' => ['nullable', Rule::in(array_keys(ColonyRegistrationData::DAYS))],
            'age' => ['nullable', 'integer', 'between:0,99'],
            'transport' => ['nullable', Rule::in(['yes', 'no'])],
            'view' => ['nullable', Rule::in(['medical', 'transport'])],
            'date' => ['nullable', 'date_format:Y-m-d'],
            'attendance_frequency' => ['nullable', Rule::in(['0', '1', '2', '3', '4+'])],
        ]);
        $records = $this->records()->filter(function (array $row) use ($filters): bool {
            $query = trim($filters['q'] ?? '');
            $frequency = $filters['attendance_frequency'] ?? null;
            $visitCount = count($row['attendance']);

            return ($query === '' || Str::contains(Str::lower(Str::ascii($row['name'])), Str::lower(Str::ascii($query)))
                    || str_contains($row['dni'], ColonyRegistrationData::dni($query)))
                && (! isset($filters['location']) || $row['location'] === $filters['location'])
                && (! isset($filters['locality']) || $row['locality'] === $filters['locality'])
                && (! isset($filters['days']) || $row['days'] === $filters['days'])
                && (! isset($filters['age']) || $row['age'] === (int) $filters['age'])
                && (! isset($filters['transport']) || $row['transport'] === ($filters['transport'] === 'yes'))
                && (($filters['view'] ?? null) !== 'medical' || $row['medical'])
                && (($filters['view'] ?? null) !== 'transport' || $row['transport'])
                    && (! isset($filters['date']) || in_array($filters['date'], $row['attendance'], true))
                    && ($frequency === null || ($frequency === '4+' ? $visitCount >= 4 : $visitCount === (int) $frequency));
        });
        if (($filters['view'] ?? null) === 'transport') {
            $records = $records->sortBy('locality');
        }

        return [$filters, $records];
    }

    private function form(?ColonyRegistration $record = null): Response
    {
        Inertia::encryptHistory();
        $qr = $record ? $this->qrWriter()->writeString($this->qrValue($record)) : '';
        $previous = $record ? ColonyRegistration::query()
            ->where('year', config('colonies.previous_year'))
            ->where('child_key', $record->child_key)
            ->with('attendances')
            ->first() : null;

        return Inertia::render('colonies/staff-form', [
            'season' => $this->season(),
            'locations' => config('colonies.locations'),
            'localities' => config('colonies.localities'),
            'emergencyRelationships' => ColonyRegistrationData::EMERGENCY_RELATIONSHIPS,
            'attendanceHistory' => $record ? [
                ['year' => $record->year, 'visits' => $this->attendanceHistory($record)],
                ...($previous ? [['year' => $previous->year, 'visits' => $this->attendanceHistory($previous)]] : []),
            ] : [],
            'record' => $record ? [
                'id' => $record->id, 'age' => $record->age, 'reference' => $record->reference,
                'location' => $record->location, 'days' => $record->assigned_days, 'data' => $record->data,
                'qr' => 'data:image/svg+xml;base64,'.base64_encode($qr),
            ] : null,
        ]);
    }

    /** @return array<string, mixed> */
    private function season(): array
    {
        $season = ColonySeason::current();

        return [
            'year' => $season->year, 'enabled' => $season->enabled, 'open' => $season->isOpen(),
            'registration_opens' => $season->registration_opens?->toDateString(),
            'registration_closes' => $season->registration_closes?->toDateString(),
            'starts_on' => $season->starts_on?->toDateString(),
            'ends_on' => $season->ends_on?->toDateString(),
            'evita_capacity' => $season->evita_capacity, 'campo_capacity' => $season->campo_capacity,
        ];
    }

    /** @return Collection<int, array<string, mixed>> */
    private function records(): Collection
    {
        return ColonyRegistration::query()->where('year', config('colonies.year'))->with('attendances')->get()
            ->map(function (ColonyRegistration $record): array {
                ['child' => $child, 'family' => $family] = $record->data;
                $careNotes = collect(ColonyRegistrationData::HEALTH_FIELDS)->except('hasInsurance')
                    ->filter(fn (string $detail, string $flag): bool => (bool) ($child[$flag] ?? false))
                    ->map(fn (string $detail): string => trim($child[$detail] ?? ''));
                $history = $this->attendanceHistory($record);
                $medical = $careNotes->map(fn (string $note): string => $note === '' ? 'Detalle no informado' : $note)->values()->all();

                return [
                    'id' => $record->id, 'qr' => $this->qrValue($record), 'location' => $record->location, 'days' => $record->assigned_days,
                    'renewal' => $record->source === 'renewal',
                    'name' => $child['childName'], 'dni' => $child['childDni'], 'age' => $record->age, 'locality' => $child['childNeighborhood'],
                    'transport' => (bool) $child['usesLineaFray'], 'medical' => $medical, 'careNotes' => (object) $careNotes->all(),
                    'gender' => ($child['childGenderOther'] ?? '') ?: $child['childGender'],
                    'address' => trim($child['childAddress'].' '.($child['childAddressNumber'] ?? '')), 'blood_type' => $child['bloodType'],
                    'guardian' => $family['guardianName'], 'phone' => $family['guardianPhone'],
                    'emergency' => $family['emergencyName'], 'emergencyPhone' => $family['emergencyPhone'],
                    'attendance' => array_column($history, 'date'),
                    'attendanceTimes' => array_column($history, 'time', 'date'),
                    'attendanceHistory' => $history,
                ];
            })->sortBy(fn (array $record): string => Str::lower(Str::ascii($record['name'])))->values();
    }

    /** @return list<array{date: string, time: ?string, location: string}> */
    private function attendanceHistory(ColonyRegistration $record): array
    {
        return $record->attendances
            ->map(fn (ColonyAttendance $attendance): array => [
                'date' => $attendance->attended_on->toDateString(),
                'time' => $attendance->created_at?->copy()->setTimezone(config('colonies.timezone'))->format('H:i'),
                'location' => $attendance->location ?? $record->location,
            ])
            ->sortBy('date')->values()->all();
    }

    private function ensureCurrent(ColonyRegistration $record): void
    {
        abort_unless($record->year === config('colonies.year'), 404);
    }

    private function qrWriter(): Writer
    {
        return new Writer(new ImageRenderer(new RendererStyle(200), new SvgImageBackEnd));
    }

    private function qrValue(ColonyRegistration $record): string
    {
        return "COLONIAS:{$record->year}:{$record->id}:{$record->reference}";
    }

    private function csvCell(mixed $value): string
    {
        $text = (string) $value;

        return preg_match('/^[\s\x{FEFF}]*[=+@-]|^[\x00-\x1f]/u', $text) ? "'".$text : $text;
    }
}
