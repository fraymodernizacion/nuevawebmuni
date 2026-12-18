<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreColonyRegistrationRequest;
use App\Models\ColonyRegistration;
use App\Models\ColonySeason;
use App\Services\ColonyEnrollment;
use App\Services\ColonyFormDrafts;
use App\Services\ColonyOperations as Ops;
use App\Services\ColonyRenewalProfiles;
use App\Services\MiCatamarca;
use App\Services\ProcedureCatalog;
use App\Support\CitizenIdentity;
use App\Support\ColonyRegistrationData;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ColonyRegistrationController extends Controller
{
    public function index(Request $request, ColonyRenewalProfiles $profiles, MiCatamarca $provider, ProcedureCatalog $catalog, ColonyFormDrafts $drafts): Response
    {
        Inertia::encryptHistory();

        $season = ColonySeason::current();
        $procedure = $catalog->get('colonias');
        $open = $season->isOpen() && $procedure['status'] === 'published';
        $locations = Ops::enrollmentLocations($season);
        $canRenew = $open && ColonyRegistration::query()->where('year', config('colonies.previous_year'))->exists();

        $tutor = CitizenIdentity::verifiedTutor($request);
        $canRegister = $tutor !== null || ! config('colonies.require_citizen_identity');
        $previous = $tutor !== null && $open ? $profiles->forGuardian($tutor['dni'])->get() : collect();
        $current = $previous->isNotEmpty() ? ColonyRegistration::query()->where('year', $season->year)
            ->whereIn('child_key', $previous->pluck('child_key'))->pluck('child_key')->flip() : collect();

        $renewal = $request->session()->get('colonies.renewal');
        $verified = $canRegister && $open
            && ($renewal['expires'] ?? 0) >= now()->timestamp
            && ($renewal['tutor_id'] ?? null) === ($tutor['id'] ?? null);
        $profile = $verified ? ($tutor !== null
            ? $previous->firstWhere('id', $renewal['id'])
            : ColonyRegistration::query()->where('year', config('colonies.previous_year'))->find($renewal['id'])) : null;
        $draft = $profile ? [
            ...$profiles->formData($profile, $request->user()?->can('manage-colonies') ?? false, $tutor !== null),
            'id' => $profile->getKey(),
        ] : null;
        $tutorId = $open ? ($tutor['id'] ?? null) : null;

        $receipts = $tutor ? $this->receiptsForGuardian($season->year, $tutor['dni']) : [];
        $receipt = $request->session()->get('colonies.receipt');
        if ($receipt && config('colonies.require_citizen_identity')) {
            $receipt = collect($receipts)->firstWhere('reference', $receipt['reference']);
        }

        return Inertia::render('colonies/public', [
            'year' => $season->year,
            'previousYear' => config('colonies.previous_year'),
            'open' => $open,
            'procedureForm' => $procedure['form'],
            'dates' => [
                'registration_opens' => $season->registration_opens?->toDateString(),
                'registration_closes' => $season->registration_closes?->toDateString(),
                'starts_on' => $season->starts_on?->toDateString(),
                'ends_on' => $season->ends_on?->toDateString(),
            ],
            'ageRange' => [config('colonies.age_min'), config('colonies.age_max')],
            'locations' => $locations,
            'localities' => config('colonies.localities'),
            'emergencyRelationships' => ColonyRegistrationData::EMERGENCY_RELATIONSHIPS,
            'canRenew' => $canRenew,
            'canRegister' => $canRegister,
            'signedIn' => $request->user() !== null,
            'localLogin' => CitizenIdentity::localLoginAvailable($request),
            'miCatamarcaLogin' => $request->user() === null && $provider->portalOrigin() !== null,
            'verifiedTutor' => $tutor ? ['guardianName' => $tutor['name'], 'guardianDni' => $tutor['dni']] : null,
            'currentReceipts' => $receipts,
            'previousParticipants' => $previous->map(fn (ColonyRegistration $record): array => [
                'id' => $record->id,
                'name' => $record->data['child']['childName'] ?? '',
                'registered' => $current->has($record->child_key),
            ])->sortBy('name')->values(),
            'renewalDraft' => $draft,
            'savedNewDraft' => $tutorId === null ? null : $drafts->read($tutorId, $season->year),
            'savedRenewalDraft' => $tutorId === null || $profile === null ? null : $drafts->read($tutorId, $season->year, $profile->id),
            'savedRenewalParticipants' => $tutorId === null ? [] : $drafts->participants($tutorId, $season->year),
            'receipt' => $receipt,
        ]);
    }

    /** @return list<array{reference: string, location: string, children: list<string>, days: list<string|null>}> */
    private function receiptsForGuardian(int $year, string $dni): array
    {
        return ColonyRegistration::query()
            ->where('year', $year)
            ->where('guardian_key', ColonyRegistrationData::identityKey($dni))
            ->orderBy('id')
            ->get()
            ->groupBy('reference')
            ->reverse()
            ->map(fn (Collection $family): array => $this->receipt($family))->values()->all();
    }

    private function receipt(Collection $family): array
    {
        $season = ColonySeason::current();
        $multiple = $family->pluck('location')->unique()->count() > 1;

        return [
            'reference' => $family->first()->reference,
            'participants' => $family->map(fn (ColonyRegistration $row): array => [
                'id' => $row->id, 'status' => $row->status, 'position' => $row->status === 'waiting' ? Ops::position($row, $season) : null,
                'hours' => $season->venue_options[$row->location]['hours'] ?? null,
                'emergencyName' => $row->data['family']['emergencyName'] ?? '', 'emergencyPhone' => $row->data['family']['emergencyPhone'] ?? '',
            ])->all(),
            'location' => $multiple ? 'Según participante' : config('colonies.locations')[$family->first()->location],
            'children' => $family->map(fn (ColonyRegistration $row): string => $row->data['child']['childName'] ?? 'Participante')->all(),
            'days' => $family->map(function (ColonyRegistration $row) use ($multiple): ?string {
                $label = ColonyRegistrationData::dayLabel($row->assigned_days);

                return $multiple ? config('colonies.locations')[$row->location].' · '.($label ?? 'Sin jornada asignada') : $label;
            })->all(),
        ];
    }

    public function store(StoreColonyRegistrationRequest $request, ColonyEnrollment $enrollment, ProcedureCatalog $catalog, ColonyRenewalProfiles $profiles, ColonyFormDrafts $drafts): RedirectResponse
    {
        $input = $request->validated();
        $participant = (int) ($input['renewalRegistration'] ?? 0);
        if (isset($input['renewalRegistration'])) {
            $this->validateRenewal($request, $profiles, (int) $input['renewalRegistration'], $input['children']);
            unset($input['renewalRegistration']);
        }

        $registrations = $enrollment->save([...$input, 'portalForm' => $catalog->submission('colonias', $request)]);
        $tutor = CitizenIdentity::verifiedTutor($request);
        if ($tutor !== null) {
            $drafts->forget($tutor['id'], $registrations[0]->year, $participant);
        }
        $request->session()->forget('colonies.renewal');
        Inertia::clearHistory();

        return to_route('colonies.index')->with('colonies.receipt', $this->receipt(collect($registrations)));
    }

    /** @param list<array{childDni: string, ...<string, mixed>}> $children */
    private function validateRenewal(Request $request, ColonyRenewalProfiles $profiles, int $registration, array $children): void
    {
        $tutor = CitizenIdentity::verifiedTutor($request);
        $selection = $request->session()->get('colonies.renewal');

        if ($tutor === null || ($selection['tutor_id'] ?? null) !== $tutor['id']
            || ($selection['id'] ?? null) !== $registration || ($selection['expires'] ?? 0) < now()->timestamp) {
            throw ValidationException::withMessages(['renewalRegistration' => 'Volvé a seleccionar al participante para iniciar su reinscripción.']);
        }

        $previous = $profiles->forGuardian($tutor['dni'])->findOrFail($registration);
        if (count($children) !== 1 || ColonyRegistrationData::identityKey($children[0]['childDni']) !== $previous->child_key) {
            throw ValidationException::withMessages(['renewalRegistration' => 'Revisá que la ficha corresponda al participante seleccionado.']);
        }
    }
}
