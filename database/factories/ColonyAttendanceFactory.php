<?php

namespace Database\Factories;

use App\Models\ColonyAttendance;
use App\Models\ColonyRegistration;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<ColonyAttendance> */
class ColonyAttendanceFactory extends Factory
{
    /** @return array<string, mixed> */
    public function definition(): array
    {
        return [
            'colony_registration_id' => ColonyRegistration::factory(),
            'attended_on' => '2027-01-20',
        ];
    }
}
