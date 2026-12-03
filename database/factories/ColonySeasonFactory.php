<?php

namespace Database\Factories;

use App\Models\ColonySeason;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<ColonySeason> */
class ColonySeasonFactory extends Factory
{
    /** @return array<string, mixed> */
    public function definition(): array
    {
        return ['year' => config('colonies.year')];
    }

    public function acceptingRegistrations(): static
    {
        return $this->state(fn (): array => [
            'enabled' => true,
            'registration_opens' => '2026-12-15',
            'registration_closes' => '2027-01-10',
            'starts_on' => '2027-01-20',
            'ends_on' => '2027-02-15',
            'evita_capacity' => 190,
            'campo_capacity' => 40,
        ]);
    }
}
