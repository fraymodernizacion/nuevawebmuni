<?php

namespace Database\Seeders;

use App\Models\ColonyAttendance;
use Illuminate\Database\Seeder;

class ColonyAttendanceSeeder extends Seeder
{
    public function run(): void
    {
        if (app()->environment(['local', 'testing'])) {
            ColonyAttendance::factory()->count(5)->create();
        }
    }
}
