<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

class CitizenModules
{
    private const array SECTIONS = ['home_search', 'home_tracking', 'account_search', 'account_start', 'account_tracking'];

    public const array KEYS = ['intake', 'lighting', 'tracking', ...self::SECTIONS];

    /** @return array<string, bool> */
    public static function visibility(): array
    {
        return DB::table('citizen_modules')->pluck('enabled', 'key')->map(fn (mixed $value): bool => (bool) $value)->all()
            + array_fill_keys(self::SECTIONS, true);
    }

    public static function setEnabled(string $key, bool $enabled): void
    {
        DB::table('citizen_modules')->upsert(
            [['key' => $key, 'enabled' => $enabled, 'created_at' => now(), 'updated_at' => now()]],
            ['key'],
            ['enabled', 'updated_at'],
        );
    }
}
