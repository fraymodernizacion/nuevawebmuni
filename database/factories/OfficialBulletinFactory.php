<?php

namespace Database\Factories;

use App\Models\OfficialBulletin;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<OfficialBulletin>
 */
class OfficialBulletinFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'number' => fake()->unique()->numerify('####-2026'), 'issued_on' => '2026-12-01', 'path' => 'bulletins/example.pdf',
        ];
    }
}
