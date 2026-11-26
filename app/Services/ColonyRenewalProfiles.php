<?php

namespace App\Services;

use App\Models\ColonyRegistration;
use App\Support\ColonyRegistrationData;
use Illuminate\Support\Arr;

class ColonyRenewalProfiles
{
    private const PUBLIC_FAMILY_FIELDS = [
        'guardianName', 'guardianDni', 'guardianPhone', 'guardianLandline', 'guardianEmail',
        'guardianRelation', 'guardianRelationOther', 'emergencyName', 'emergencyPhone', 'emergencyRelation',
    ];

    private const FAMILY_ADDRESS_FIELDS = [
        'guardianAddressSame', 'guardianAddress', 'guardianAddressNumber', 'guardianNeighborhood',
    ];

    private const PARTICIPANT_FIELDS = [
        'childName', 'childDni', 'childDob', 'childAddress', 'childAddressNumber', 'childNeighborhood',
        'childGender', 'childGenderOther', 'bloodType', 'doctorName', 'doctorPhone', 'usesLineaFray',
    ];

    private const PUBLIC_PARTICIPANT_FIELDS = [
        'childName', 'childDni', 'childDob', 'childNeighborhood', 'childGender', 'childGenderOther', 'bloodType', 'usesLineaFray',
    ];

    public function linkedParticipant(string $guardianDni, string $participantDni): ?ColonyRegistration
    {
        return ColonyRegistration::query()->where('year', config('colonies.previous_year'))
            ->where('guardian_key', ColonyRegistrationData::identityKey($guardianDni))
            ->where('child_key', ColonyRegistrationData::identityKey($participantDni))
            ->first();
    }

    /** @return array{family: array<string, mixed>, child: array<string, mixed>, location: string} */
    public function formData(ColonyRegistration $record, bool $staff): array
    {
        $familyFields = $staff
            ? [...self::PUBLIC_FAMILY_FIELDS, ...self::FAMILY_ADDRESS_FIELDS]
            : self::PUBLIC_FAMILY_FIELDS;
        $childFields = $staff ? [
            ...self::PARTICIPANT_FIELDS,
            ...array_keys(ColonyRegistrationData::HEALTH_FIELDS),
            ...array_values(ColonyRegistrationData::HEALTH_FIELDS),
        ] : self::PUBLIC_PARTICIPANT_FIELDS;

        return [
            'family' => Arr::only($record->data['family'], $familyFields),
            'child' => Arr::only($record->data['child'], $childFields),
            'location' => $record->location,
        ];
    }
}
