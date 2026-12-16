<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

class CitizenModules
{
    public const array KEYS = ['intake', 'lighting', 'tracking'];

    /** @return array<string, bool> */
    public static function visibility(): array
    {
        return DB::table('citizen_modules')->pluck('enabled', 'key')->map(fn (mixed $value): bool => (bool) $value)->all();
    }

    public static function setEnabled(string $key, bool $enabled): void
    {
        DB::table('citizen_modules')->where('key', $key)->update(['enabled' => $enabled, 'updated_at' => now()]);
    }
}
