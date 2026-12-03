<?php

namespace Database\Factories;

use App\Models\Enrollment;
use App\Services\EducationCalendar;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Enrollment> */
class EnrollmentFactory extends Factory
{
    public function definition(): array
    {
        return [
            'cycle' => EducationCalendar::CYCLE,
            'student_dni' => fake()->unique()->numerify('91######'),
            'student_name' => fake()->name(),
            'guardian_dni' => fake()->numerify('90######'),
            'level' => 'secundario',
            'grade' => 1,
            'source' => 'roster',
        ];
    }
}
