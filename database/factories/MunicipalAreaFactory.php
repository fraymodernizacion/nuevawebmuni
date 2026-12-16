<?php

namespace Database\Factories;

use App\Models\MunicipalArea;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<MunicipalArea>
 */
class MunicipalAreaFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->unique()->company(), 'sort_order' => 10, 'people' => [['name' => fake()->name(), 'position' => 'Director', 'email' => null]],
        ];
    }
}
