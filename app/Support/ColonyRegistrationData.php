<?php

namespace App\Support;

use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class ColonyRegistrationData
{
    public const WEEKDAYS = ['L' => 'Lunes', 'M' => 'Martes', 'X' => 'Miércoles', 'J' => 'Jueves', 'V' => 'Viernes', 'S' => 'Sábado', 'D' => 'Domingo'];

    public const DAY_RULE = 'regex:/^(?:MAR-JUE|MIE-VIE|(?=.)L?M?X?J?V?S?D?)$/D';

    public static function dayLabel(?string $code): ?string
    {
        if (! $code) {
            return null;
        }

        return self::DAYS[$code] ?? collect(self::WEEKDAYS)->only(str_split($code))->join(', ', ' y ');
    }

    public const HEALTH_FIELDS = [
        'hasChronicDisease' => 'chronicDiseaseDetails',
        'isAllergic' => 'allergyDetails',
        'takesMedication' => 'medicationDetails',
        'hasDietaryRestriction' => 'dietaryDetails',
        'hasPhysicalLimitation' => 'physicalLimitationDetails',
        'hasInsurance' => 'insuranceDetails',
    ];

    public const EMERGENCY_RELATIONSHIPS = ['Madre', 'Padre', 'Tutor legal', 'Abuelo/a', 'Tío/a', 'Hermano/a', 'Vecino/a', 'Amigo/a', 'Otro'];

    public const DAYS = ['MAR-JUE' => 'Martes y jueves', 'MIE-VIE' => 'Miércoles y viernes'];

    public static function identityKey(string $value): string
    {
        return hash_hmac('sha256', $value, config('app.key'));
    }

    public static function dni(string $value): string
    {
        return preg_replace('/[.\s-]+/', '', $value);
    }

    public static function ageOn(string $birthdate, string $date): int
    {
        return (int) Carbon::parse($birthdate)->diffInYears(Carbon::parse($date));
    }

    public static function assignedDays(string $locality, string $location): ?string
    {
        if ($location === 'CAMPO') {
            return 'MAR-JUE';
        }

        return match (Str::lower(Str::ascii(trim($locality)))) {
            'san antonio', 'la falda' => 'MIE-VIE',
            'villa las pirquitas', 'pirquitas', 'pomancillo este', 'pomancillo oeste', 'pomancillo',
            'collagasta', 'la carrera', 'la tercena', 'sierra brava', 'piedra blanca' => 'MAR-JUE',
            default => null,
        };
    }

    /** @return array<string, mixed> */
    public static function rules(int $maxChildren = 3): array
    {
        $rules = [
            'children' => ['required', 'array', 'list', 'min:1', 'max:'.$maxChildren],
            'guardianDni' => ['required', 'digits_between:7,8'],
            'emergencyRelation' => ['required', Rule::in(self::EMERGENCY_RELATIONSHIPS)],
            'emergencyRelationOther' => ['exclude_unless:emergencyRelation,Otro', 'required', 'string', 'max:100'],
            'guardianEmail' => ['nullable', 'email:rfc', 'max:254'],
            'guardianAddressSame' => ['required', 'boolean'],
            'guardianAddress' => ['required_if:guardianAddressSame,false', 'nullable', 'string', 'max:180'],
            'guardianNeighborhood' => ['required_if:guardianAddressSame,false', 'nullable', 'string', 'max:120'],
            'guardianRelationOther' => ['required_if:guardianRelation,Otro', 'nullable', 'string', 'max:100'],
            'authMedical' => ['required', 'accepted'],
            'authActivities' => ['required', 'accepted'],
            'authImage' => ['required', 'boolean'],
            'affidavitAccepted' => ['required', 'accepted'],
            'children.*.childDni' => ['required', 'digits_between:7,8', 'distinct:strict'],
            'children.*.childDob' => ['required', 'date_format:Y-m-d'],
            'children.*.childGender' => ['required', Rule::in(['Femenino', 'Masculino', 'Otro', 'Prefiero no decirlo'])],
            'children.*.childGenderOther' => ['required_if:children.*.childGender,Otro', 'nullable', 'string', 'max:100'],
            'children.*.bloodType' => ['required', Rule::in(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'])],
            'children.*.usesLineaFray' => ['required', 'boolean'],
        ];

        foreach (['guardianName', 'guardianPhone', 'guardianRelation', 'emergencyName', 'emergencyPhone', 'children.*.childName', 'children.*.childAddress', 'children.*.childNeighborhood'] as $key) {
            $rules[$key] = ['required', 'string', 'max:180'];
        }

        foreach (['guardianLandline', 'guardianAddressNumber', 'children.*.childAddressNumber', 'children.*.doctorName', 'children.*.doctorPhone'] as $key) {
            $rules[$key] = ['nullable', 'string', 'max:120'];
        }

        foreach (self::HEALTH_FIELDS as $flag => $details) {
            $rules['children.*.'.$flag] = ['required', 'boolean'];
            $rules['children.*.'.$details] = ['required_if:children.*.'.$flag.',true', 'nullable', 'string', 'max:1000'];
        }

        return $rules;
    }
}
