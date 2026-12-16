<?php

namespace Database\Factories;

use App\Models\Procurement;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Procurement>
 */
class ProcurementFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'kind' => 'Licitación pública', 'number' => fake()->unique()->numerify('####/2026'),
            'subject' => fake()->sentence(), 'issued_on' => '2026-01-15', 'status' => 'En evaluación', 'published' => false,
        ];
    }
}
