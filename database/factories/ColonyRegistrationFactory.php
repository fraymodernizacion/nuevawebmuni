<?php

namespace Database\Factories;

use App\Models\ColonyRegistration;
use App\Support\ColonyRegistrationData;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/** @extends Factory<ColonyRegistration> */
class ColonyRegistrationFactory extends Factory
{
    /** @return array<string, mixed> */
    public function definition(): array
    {
        $dni = (string) fake()->unique()->numberBetween(30_000_000, 70_000_000);
        $guardianDni = (string) fake()->numberBetween(15_000_000, 39_000_000);
        $email = fake()->safeEmail();

        return [
            'year' => config('colonies.year'),
            'location' => 'EVITA',
            'child_key' => ColonyRegistrationData::identityKey($dni),
            'guardian_key' => ColonyRegistrationData::identityKey($guardianDni),
            'reference' => Str::upper(Str::random(12)),
            'age' => 8,
            'assigned_days' => 'MIE-VIE',
            'source' => 'staff',
            'data' => [
                'child' => ['childDni' => $dni, 'childName' => fake()->name(), 'childDob' => '2018-07-10', 'childGender' => 'Prefiero no decirlo',
                    'childNeighborhood' => 'San Antonio', 'childAddress' => 'Casa 1', 'bloodType' => 'O+', 'usesLineaFray' => false],
                'family' => ['guardianName' => fake()->name(), 'guardianDni' => $guardianDni, 'guardianEmail' => $email, 'guardianPhone' => '3834000000',
                    'emergencyName' => fake()->name(), 'emergencyPhone' => '3834111111'],
            ],
        ];
    }
}
