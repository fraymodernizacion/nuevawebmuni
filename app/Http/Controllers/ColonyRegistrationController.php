<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreColonyRegistrationRequest;
use App\Models\ColonyRegistration;
use App\Models\ColonySeason;
use App\Services\ColonyEnrollment;
use App\Services\ColonyRenewalProfiles;
use App\Services\MiCatamarca;
use App\Services\ProcedureCatalog;
use App\Support\CitizenIdentity;
use App\Support\ColonyRegistrationData;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ColonyRegistrationController extends Controller
{
    public function index(Request $request, ColonyRenewalProfiles $profiles, MiCatamarca $provider, ProcedureCatalog $catalog): Response
    {
        Inertia::encryptHistory();

        $season = ColonySeason::current();
        $procedure = $catalog->get('colonias');
        $open = $season->isOpen() && $procedure['status'] === 'published';
        $counts = ColonyRegistration::query()->where('year', $season->year)
            ->selectRaw('location, count(*) as total')->groupBy('location')->pluck('total', 'location');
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
            'locations' => collect(config()->array('colonies.locations'))->map(fn (string $name, string $code) => [
                'name' => $name,
                'remaining' => max(0, $season->capacity($code) - ($counts[$code] ?? 0)),
            ]),
            'localities' => config('colonies.localities'),
            'emergencyRelationships' => ColonyRegistrationData::EMERGENCY_RELATIONSHIPS,
            'canRenew' => $canRenew,
            'canRegister' => $canRegister,
            'localLogin' => CitizenIdentity::localLoginAvailable($request),
            'miCatamarcaLogin' => $request->user() === null && $provider->portalOrigin() !== null,
            'verifiedTutor' => $tutor ? ['guardianName' => $tutor['name'], 'guardianDni' => $tutor['dni']] : null,
            'previousParticipants' => $previous->map(fn (ColonyRegistration $record): array => [
                'id' => $record->id,
                'name' => $record->data['child']['childName'] ?? '',
                'registered' => $current->has($record->child_key),
            ])->sortBy('name')->values(),
            'renewalDraft' => $draft,
            'receipt' => $request->session()->get('colonies.receipt'),
        ]);
    }

    public function store(StoreColonyRegistrationRequest $request, ColonyEnrollment $enrollment, ProcedureCatalog $catalog, ColonyRenewalProfiles $profiles): RedirectResponse
    {
        $input = $request->validated();
        if (isset($input['renewalRegistration'])) {
            $this->validateRenewal($request, $profiles, (int) $input['renewalRegistration'], $input['children']);
            unset($input['renewalRegistration']);
        }

        $registrations = $enrollment->save([...$input, 'portalForm' => $catalog->submission('colonias', $request)]);
        $request->session()->forget('colonies.renewal');
        Inertia::clearHistory();

        return to_route('colonies.index')->with('colonies.receipt', [
            'reference' => $registrations[0]->reference,
            'location' => config('colonies.locations')[$registrations[0]->location],
            'children' => array_map(fn (ColonyRegistration $record): string => $record->data['child']['childName'] ?? '', $registrations),
        ]);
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
