<?php

namespace App\Services;

use App\Models\ColonyRegistration;
use App\Models\WorkshopProfile;
use App\Models\WorkshopRegistration;
use App\Support\ColonyRegistrationData;
use Illuminate\Support\Arr;
use Illuminate\Validation\ValidationException;

class WorkshopProfiles
{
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
