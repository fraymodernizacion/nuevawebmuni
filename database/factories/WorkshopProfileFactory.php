<?php

namespace Database\Factories;

use App\Models\WorkshopProfile;
use App\Models\WorkshopRegistration;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<WorkshopProfile>
 */
class WorkshopProfileFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $dni = (string) fake()->unique()->numberBetween(20000000, 39999999);
        $key = WorkshopRegistration::participantKey($dni);

        return [
            'owner_key' => $key, 'participant_key' => $key, 'source' => 'talleres_2026', 'data' => ['name' => fake()->name(), 'dni' => $dni, 'birth' => '1990-05-12'],
        ];
    }
}
