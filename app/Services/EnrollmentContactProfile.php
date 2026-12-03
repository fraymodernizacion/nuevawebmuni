<?php

namespace App\Services;

use App\Models\Enrollment;
use Illuminate\Support\Arr;

final class EnrollmentContactProfile
{
    private const array STUDENT_FIELDS = ['name', 'birth_date', 'address'];

    private const array GUARDIAN_FIELDS = ['name', 'relationship', 'phone', 'alternate_phone', 'email', 'address'];

    /** @return array<string, list<string>> */
    public static function rules(bool $hasAlternateGuardian, string $root = 'contact'): array
    {
        $roles = ['student' => self::STUDENT_FIELDS, 'guardian' => self::GUARDIAN_FIELDS];
        if ($hasAlternateGuardian) {
            $roles['alternate_guardian'] = self::GUARDIAN_FIELDS;
        }

        $rules = [$root => ['sometimes', 'array:'.implode(',', array_keys($roles))]];
        foreach ($roles as $role => $fields) {
            $rules["{$root}.{$role}"] = ['sometimes', 'array:'.implode(',', $fields)];
            foreach ($fields as $field) {
                $rules["{$root}.{$role}.{$field}"] = match ($field) {
                    'name' => $role === 'student' ? ['sometimes', 'required', 'string', 'max:160'] : ['nullable', 'string', 'max:160'],
                    'email' => ['nullable', 'email:rfc', 'max:254'],
                    'birth_date' => ['nullable', 'date_format:Y-m-d', 'before_or_equal:today'],
                    'address' => ['nullable', 'string', 'max:255'],
                    'relationship' => ['nullable', 'string', 'max:80'],
                    default => ['nullable', 'string', 'max:35'],
                };
            }
        }

        return $rules;
    }

    /** @return array<string, array<string, string|null>> */
    public static function current(Enrollment $enrollment): array
    {
        $saved = $enrollment->contact_profile ?? [];
        $profile = [
            'student' => array_replace(['name' => $enrollment->student_name], Arr::only($saved['student'] ?? [], self::STUDENT_FIELDS)),
            'guardian' => array_replace(['phone' => $enrollment->guardian_phone], $saved['guardian'] ?? []),
        ];

        if ($enrollment->alternate_guardian_dni !== null) {
            $profile['alternate_guardian'] = $saved['alternate_guardian'] ?? [];
        }

        return $profile;
    }

    /**
     * @param  array<string, array<string, string|null>>  $updates
     * @return array{contact_profile: array<string, array<string, string|null>>, contact_changes: list<string>, student_name: string, guardian_phone: ?string}
     */
    public static function reviewed(Enrollment $enrollment, array $updates): array
    {
        $profile = self::current($enrollment);
        $changes = [];
        foreach (array_intersect_key($updates, $profile) as $role => $fields) {
            foreach ($fields as $field => $value) {
                if (($profile[$role][$field] ?? null) !== $value) {
                    $changes[] = "{$role}.{$field}";
                }
                $profile[$role][$field] = $value;
            }
        }

        return [
            'contact_profile' => $profile,
            'contact_changes' => $changes,
            'student_name' => $profile['student']['name'],
            'guardian_phone' => $profile['guardian']['phone'],
        ];
    }
}
