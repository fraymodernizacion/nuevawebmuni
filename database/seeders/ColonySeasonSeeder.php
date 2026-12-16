<?php

namespace Database\Seeders;

use App\Models\ColonySeason;
use Illuminate\Database\Seeder;

class ColonySeasonSeeder extends Seeder
{
    public function run(): void
    {
        ColonySeason::query()->firstOrCreate(['year' => config('colonies.year')]);
    }
}
