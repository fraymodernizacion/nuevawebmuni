<?php

namespace App\Services;

use App\Models\ColonyRegistration;
use App\Support\ColonyRegistrationData;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Arr;
use Illuminate\Support\Str;

class ColonyRenewalProfiles
{
    private const PUBLIC_FAMILY_FIELDS = [
        'guardianName', 'guardianDni', 'guardianPhone', 'guardianLandline', 'guardianEmail',
        'guardianRelation', 'guardianRelationOther', 'emergencyName', 'emergencyPhone', 'emergencyRelation', 'emergencyRelationOther',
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

    /** @return Builder<ColonyRegistration> */
    public function previous(): Builder
    {
        return ColonyRegistration::query()->where('year', config('colonies.previous_year'))->where('status', 'confirmed');
    }

    /** @return array{matches:list<array<string,mixed>>,more:bool} */
    public function search(string $term): array
    {
        $normalized = Str::lower(Str::ascii(Str::squish($term)));
        $digits = ColonyRegistrationData::dni($term);
        $query = $this->previous();
        $byDni = ctype_digit($digits);
        if ($byDni) {
            $key = ColonyRegistrationData::identityKey($digits);
            $query->where(fn (Builder $q) => $q->where('child_key', $key)->orWhere('guardian_key', $key));
        }
        $matches = [];
        foreach ($query->orderBy('id')->cursor() as $previous) {
            $data = $previous->data;
            $name = $data['child']['childName'] ?? '';
            $guardian = $data['family']['guardianName'] ?? '';
            $names = Str::lower(Str::ascii(Str::squish($name.' '.$guardian)));
            if (! $byDni && ! Str::containsAll($names, explode(' ', $normalized))) {
                continue;
            }
            $matches[$previous->child_key] = [
                'id' => $previous->id, 'name' => $name, 'dni' => $data['child']['childDni'] ?? '',
                'guardian' => $guardian, 'locality' => $data['child']['childNeighborhood'] ?? '',
            ];
            if (count($matches) > 25) {
                break;
            }
        }
        $current = ColonyRegistration::query()->where('year', config('colonies.year'))->whereIn('child_key', array_keys($matches))->get(['id', 'child_key', 'status'])->keyBy('child_key');
        $rows = [];
        foreach (array_slice($matches, 0, 25, true) as $key => $match) {
            $rows[] = [...$match, 'currentId' => $current->get($key)?->id, 'status' => $current->get($key)?->status];
        }

        return ['matches' => $rows, 'more' => count($matches) > 25];
    }

    /** @return Builder<ColonyRegistration> */
    public function forGuardian(string $guardianDni): Builder
    {
        return ColonyRegistration::query()->where('year', config('colonies.previous_year'))
            ->where('guardian_key', ColonyRegistrationData::identityKey($guardianDni));
    }

    public function linkedParticipant(string $guardianDni, string $participantDni): ?ColonyRegistration
    {
        return $this->forGuardian($guardianDni)
            ->where('child_key', ColonyRegistrationData::identityKey($participantDni))
            ->first();
    }

    /** @return array{family: array<string, mixed>, child: array<string, mixed>} */
    public function formData(ColonyRegistration $record, bool $staff, bool $verifiedTutor = false): array
    {
        $canReviewFullProfile = $staff || $verifiedTutor;
        $familyFields = $canReviewFullProfile
            ? [...self::PUBLIC_FAMILY_FIELDS, ...self::FAMILY_ADDRESS_FIELDS]
            : self::PUBLIC_FAMILY_FIELDS;
        if ($canReviewFullProfile) {
            $familyFields[] = 'emergencyDni';
        }

        $childFields = $canReviewFullProfile ? [
            ...self::PARTICIPANT_FIELDS,
            ...array_keys(ColonyRegistrationData::HEALTH_FIELDS),
            ...array_values(ColonyRegistrationData::HEALTH_FIELDS),
        ] : self::PUBLIC_PARTICIPANT_FIELDS;

        return [
            'family' => Arr::only($record->data['family'] ?? [], $familyFields),
            'child' => Arr::only($record->data['child'] ?? [], $childFields),
        ];
    }
}
