<?php

namespace App\Services;

use App\Models\ColonyRegistration;
use App\Models\WorkshopProfile;
use App\Models\WorkshopRegistration;
use App\Support\ColonyRegistrationData;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

class WorkshopProfiles
{
    /** @param array{id:int,dni:string,name:string} $identity
     * @return Collection<int, WorkshopRegistration> */
    public function registrations(array $identity): Collection
    {
        $owner = WorkshopRegistration::participantKey($identity['dni']);
        $legacyKeys = WorkshopProfile::query()
            ->where('owner_key', $owner)
            ->whereIn('source', ['talleres_2026', 'colonias_2026'])
            ->get()
            ->filter(fn (WorkshopProfile $profile): bool => ($profile->participant_key === $profile->owner_key) === (WorkshopProfile::age($profile->data['birth']) >= 18))
            ->pluck('participant_key');

        return WorkshopRegistration::query()
            ->where(function (Builder $query) use ($identity, $legacyKeys, $owner): void {
                $query->where('user_id', $identity['id'])->orWhere('responsible_key', $owner)->orWhere(function (Builder $legacy) use ($legacyKeys): void {
                    $legacy->whereNotNull('legacy_key')->whereIn('participant_key', $legacyKeys);
                });
            })
            ->with('workshop')
            ->orderByDesc('season')
            ->latest('id')
            ->get();
    }

    /** @param array{id:int,dni:string,name:string} $identity
     * @return list<array{id:int,year:int,participant:string,workshop:string,status:string}> */
    public function history(array $identity): array
    {
        return $this->registrations($identity)->map(fn (WorkshopRegistration $record): array => [
            'id' => $record->id,
            'year' => $record->season,
            'participant' => $record->data['name'],
            'workshop' => $record->data['workshop_name'] ?? $record->workshop->name,
            'status' => $record->participant_key === null ? 'Baja' : ($record->season === WorkshopRegistration::CURRENT_SEASON ? 'Inscripto' : 'Temporada anterior'),
        ])->all();
    }

    private const FIELDS = ['name', 'dni', 'birth', 'address', 'phone', 'email', 'relationship', 'emergency', 'emergency_phone', 'emergency_relationship', 'medical', 'blood_type', 'insurance'];

    /** @return list<array<string,mixed>> */
    public function available(string $dni, ?int $version = null): array
    {
        $owner = WorkshopRegistration::participantKey($dni);
        $profiles = [];
        foreach (ColonyRegistration::query()->where('guardian_key', $owner)->whereIn('year', [config('colonies.year'), config('colonies.previous_year')])->orderBy('year')->get() as $record) {
            $data = $record->data;
            $child = $data['child'] ?? [];
            $family = $data['family'] ?? [];
            if (empty($child['childDob']) || empty($child['childDni']) || WorkshopProfile::age($child['childDob']) >= 18) {
                continue;
            }
            $medical = [];
            foreach (ColonyRegistrationData::HEALTH_FIELDS as $flag => $detail) {
                if ($flag === 'hasInsurance' || ! isset($child[$flag])) {
                    continue;
                }
                $label = match ($flag) {
                    'hasChronicDisease' => 'Enfermedad crónica','isAllergic' => 'Alergias','takesMedication' => 'Medicación','hasDietaryRestriction' => 'Restricción alimentaria','hasPhysicalLimitation' => 'Limitación física',
                };
                $medical[] = $label.' · '.(filter_var($child[$flag], FILTER_VALIDATE_BOOLEAN) ? ($child[$detail] ?? 'Sí') : 'No');
            }
            $profiles[$record->child_key] = [
                'name' => $child['childName'] ?? '', 'dni' => $child['childDni'], 'birth' => $child['childDob'],
                'address' => trim(implode(' ', Arr::only($child, ['childAddress', 'childAddressNumber', 'childNeighborhood']))),
                'phone' => $family['guardianPhone'] ?? '', 'email' => $family['guardianEmail'] ?? '',
                'relationship' => $family['guardianRelation'] ?? '', 'emergency' => $family['emergencyName'] ?? '',
                'emergency_phone' => $family['emergencyPhone'] ?? '', 'emergency_relationship' => $family['emergencyRelation'] ?? '',
                'medical' => implode("\n", $medical), 'insurance' => $child['insuranceDetails'] ?? '', 'blood_type' => $child['bloodType'] ?? '',
            ];
        }
        foreach (WorkshopProfile::where('owner_key', $owner)->get() as $profile) {
            $data = $profile->data;
            if (($profile->participant_key === $owner) !== (WorkshopProfile::age($data['birth']) >= 18)) {
                continue;
            }
            if (! isset($profiles[$profile->participant_key]) || isset($data['declaration'])) {
                $fields = Arr::only($data, self::FIELDS);
                if ($version !== null && $this->canReuse($profile, $version)) {
                    $fields['saved'] = [
                        'id' => $profile->id,
                        'answers' => $data['submission']['answers'] ?? [],
                    ];
                }
                $profiles[$profile->participant_key] = $fields;
            }
        }

        return array_values($profiles);
    }

    public function canReuse(WorkshopProfile $profile, int $version): bool
    {
        $data = $profile->data;

        return ! empty($data['reuse_profile'])
            && ! empty($data['declaration'])
            && ($data['submission']['version'] ?? 1) === $version
            && ($profile->participant_key === $profile->owner_key) === (WorkshopProfile::age($data['birth']) >= 18);
    }

    /** @param array<string,mixed> $data */
    public function save(string $dni, array $data): WorkshopProfile
    {
        $owner = WorkshopRegistration::participantKey($dni);
        $key = WorkshopRegistration::participantKey($data['dni']);
        $profile = WorkshopProfile::firstOrNew(['owner_key' => $owner, 'participant_key' => $key]);
        $available = $profile->exists ? [] : $this->available($dni);
        $colony = collect($available)->firstWhere('dni', $data['dni']);
        if (! $profile->exists && ! $colony && WorkshopProfile::where('participant_key', $key)->whereIn('source', ['talleres_2026', 'colonias_2026'])->whereNotNull('owner_key')->exists()) {
            throw ValidationException::withMessages(['dni' => 'No pudimos verificar el vínculo con esta ficha. Consultá al municipio.']);
        }
        if ($profile->exists && $profile->data['birth'] !== $data['birth']) {
            throw ValidationException::withMessages(['birth' => 'La fecha de nacimiento no coincide con la ficha. Solicitá la corrección en el municipio.']);
        }
        if ($colony && $colony['birth'] !== $data['birth']) {
            throw ValidationException::withMessages(['birth' => 'La fecha de nacimiento no coincide con la de Colonias.']);
        }
        if ($profile->exists && $profile->data === $data) {
            return $profile;
        }
        $profile->source ??= 'portal';
        $profile->data = $data;
        $profile->save();

        return $profile;
    }
}
