<?php

namespace App\Support;

use Illuminate\Support\LazyCollection;
use Illuminate\Support\Str;

class AttendanceNameSearch
{
    /**
     * @param  LazyCollection<int, array{id: int, name: string, detail: string}>  $participants
     * @return array{matches: list<array{id: int, name: string, detail: string}>, more: bool}
     */
    public static function find(LazyCollection $participants, string $name): array
    {
        $words = explode(' ', self::normalize($name));
        $matches = $participants
            ->filter(fn (array $person): bool => Str::containsAll(self::normalize($person['name']), $words))
            ->take(13)->values()->all();

        return ['matches' => array_slice($matches, 0, 12), 'more' => count($matches) > 12];
    }

    public static function documentHint(?string $dni): string
    {
        return $dni ? 'DNI termina en '.substr(ColonyRegistrationData::dni($dni), -3) : '';
    }

    private static function normalize(string $value): string
    {
        return Str::lower(Str::ascii(Str::squish($value)));
    }
}
