<?php

namespace App\Services;

use App\Models\ColonyRegistration;
use App\Models\ColonySeason;
use App\Support\ColonyRegistrationData;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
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

            $renewal = $staff ? ($input['renewalRegistration'] ?? null) : null;
            unset($input['renewalRegistration']);
            if ($renewal !== null) {
                $previous = ColonyRegistration::query()->where('year', config('colonies.previous_year'))->where('status', 'confirmed')->lockForUpdate()->find($renewal);
                if (! $previous || count($input['children']) !== 1 || $previous->child_key !== ColonyRegistrationData::identityKey($input['children'][0]['childDni'])) {
                    throw ValidationException::withMessages(['renewalRegistration' => 'El DNI no coincide con la ficha anterior. Volvé a buscar al participante.']);
                }
            }
            $rules = $season->assignments();
            $children = $input['children'];
            $records = ColonyRegistration::query()->where('year', $season->year);

            $assignments = [];
            $usage = [];
            $waiting = [];
            if ($existing) {
                $existing = ColonyOperations::records()->lockForUpdate()->findOrFail($existing->id);
            }
            foreach ($children as $index => $child) {
                $locality = $child['childNeighborhood'];
                if ($existing && ($existing->data['child']['childNeighborhood'] ?? null) === $locality) {
                    $assignments[$index] = ['location' => $existing->location, 'days' => $existing->assigned_days];

                    continue;
                }
                if (! isset($rules[$locality])) {
                    throw ValidationException::withMessages(["children.$index.childNeighborhood" => 'La localidad no tiene sede asignada.']);
                }
                $assignments[$index] = $rules[$locality];
                $location = $rules[$locality]['location'];
                $days = $rules[$locality]['days'];
                $usage[$location] ??= ColonyOperations::usage($season, $location, $existing?->id, true);
                if (! ColonyOperations::available($season, $location, $days, $usage[$location])) {
                    if ($existing || ! ($input['acceptWaitlist'] ?? false)) {
                        throw ValidationException::withMessages(['selectedLocation' => config('colonies.locations')[$location].' no tiene cupo suficiente. Podés solicitar lista de espera.']);
                    }
                    $waiting[$index] = true;
                }
                foreach (ColonyOperations::slots($season, $location, $days) as $slot) {
                    $usage[$location][$slot] = ($usage[$location][$slot] ?? 0) + 1;
                }
            }

            $reference = $existing?->reference ?? $this->availableReference($season->year);
            $family = Arr::except($input, ['acceptWaitlist', 'selectedLocation', 'children', 'portalForm']);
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
                    $renewal !== null => 'renewal',
                    $staff => 'staff',
                    in_array($childKey, $previousChildren, true) => 'renewal',
                    default => 'public',
                };
                $registration = $existing ?? new ColonyRegistration;
                if ($existing && $registration->data['child']['childNeighborhood'] !== $child['childNeighborhood']) {
                    $registration->fill(['team' => null, 'teacher_id' => null]);
                }
                $registration->fill([
                    'year' => $season->year, 'status' => isset($waiting[$index]) ? 'waiting' : 'confirmed',
                    'location' => $assignments[$index]['location'],
                    'child_key' => $childKey,
                    'guardian_key' => $guardianKey,
                    'reference' => $reference,
                    'age' => $age,
                    'assigned_days' => $assignments[$index]['days'],
                    'source' => $existing?->source ?? $source,
                    'data' => [
                        'child' => $child,
                        'family' => $family,
                        'portalForm' => $existing?->data['portalForm'] ?? $input['portalForm'] ?? null,
                    ],
                ])->save();

                ColonyOperations::log(match (true) {
                    $existing !== null => 'Edición de ficha',
                    isset($waiting[$index]) => 'Ingreso en espera',
                    $renewal !== null => 'Reinscripción desde el panel',
                    default => 'Inscripción',
                }, $registration, $renewal !== null ? 'Ficha anterior N.º '.$renewal : null);
                $registrations[] = $registration;
            }

            if ($existing === null) {
                app(MunicipalMail::class)->colonies($registrations);
            }

            return $registrations;
        }, attempts: 3);
    }

    private function availableReference(int $year): string
    {
        do {
            $reference = (string) random_int(100000, 999999);
        } while (ColonyRegistration::query()->where('year', $year)->where('reference', $reference)->exists());

        return $reference;
    }
}
