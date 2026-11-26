<?php

namespace App\Services;

use App\Models\ColonyRegistration;
use App\Models\ColonySeason;
use App\Support\ColonyRegistrationData;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ColonyEnrollment
{
    /** @return list<ColonyRegistration> */
    public function save(array $input, bool $staff = false, ?ColonyRegistration $existing = null): array
    {
        return DB::connection(config('colonies.connection'))->transaction(function () use ($input, $staff, $existing): array {
            $season = ColonySeason::query()->where('year', config('colonies.year'))->lockForUpdate()->first();

            if (! $season || (! $staff && ! $season->isOpen())) {
                throw ValidationException::withMessages(['selectedLocation' => 'Las inscripciones están cerradas.']);
            }

            if (! $season->starts_on) {
                throw ValidationException::withMessages(['selectedLocation' => 'Primero configurá la fecha de inicio de la colonia.']);
            }

            $location = $input['selectedLocation'];
            $children = $input['children'];
            $records = ColonyRegistration::query()->where('year', $season->year);

            if (! $staff && (clone $records)->where('location', $location)->count() + count($children) > $season->capacity($location)) {
                throw ValidationException::withMessages(['selectedLocation' => 'La sede elegida no tiene cupo suficiente.']);
            }

            $reference = $existing?->reference ?? Str::upper(Str::random(12));
            $family = Arr::except($input, ['selectedLocation', 'children']);
            $guardianKey = ColonyRegistrationData::identityKey($family['guardianDni']);
            $childKeys = array_map(fn (array $child): string => ColonyRegistrationData::identityKey($child['childDni']), $children);
            $previousChildren = $staff ? [] : ColonyRegistration::query()
                ->where('year', config('colonies.previous_year'))
                ->whereIn('child_key', $childKeys)
                ->pluck('child_key')->all();

            $registrations = [];
            foreach ($children as $index => $child) {
                $childKey = $childKeys[$index];
                $duplicate = (clone $records)->where('child_key', $childKey)
                    ->when($existing, fn ($query) => $query->whereKeyNot($existing->getKey()))->exists();

                if ($duplicate) {
                    throw ValidationException::withMessages(["children.$index.childDni" => 'Este DNI ya está inscripto en la temporada.']);
                }

                $age = ColonyRegistrationData::ageOn($child['childDob'], $season->starts_on->toDateString());
                $min = config('colonies.age_min');
                $max = config('colonies.age_max');

                if ($age < $min || $age > $max) {
                    throw ValidationException::withMessages(["children.$index.childDob" => "La edad al inicio de la colonia debe estar entre $min y $max años."]);
                }

                foreach (ColonyRegistrationData::HEALTH_FIELDS as $flag => $details) {
                    if (! $child[$flag]) {
                        $child[$details] = null;
                    }
                }
                $source = match (true) {
                    $staff => 'staff',
                    in_array($childKey, $previousChildren, true) => 'renewal',
                    default => 'public',
                };
                $registration = $existing ?? new ColonyRegistration;
                $registration->fill([
                    'year' => $season->year,
                    'location' => $location,
                    'child_key' => $childKey,
                    'guardian_key' => $guardianKey,
                    'reference' => $reference,
                    'age' => $age,
                    'assigned_days' => $existing ? $existing->assigned_days : ColonyRegistrationData::assignedDays($child['childNeighborhood']),
                    'source' => $existing?->source ?? $source,
                    'data' => ['child' => $child, 'family' => $family],
                ])->save();

                $registrations[] = $registration;
            }

            return $registrations;
        }, attempts: 3);
    }
}
