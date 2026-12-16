<?php

namespace Database\Seeders;

use App\Models\ColonyRegistration;
use Illuminate\Database\Seeder;

class ColonyRegistrationSeeder extends Seeder
{
    public function run(): void
    {
        if (app()->environment(['local', 'testing'])) {
            ColonyRegistration::factory()->count(5)->create();
        }
    }
}
