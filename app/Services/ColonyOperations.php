<?php

namespace App\Services;

use App\Models\ColonyRegistration;
use App\Models\ColonySeason;
use App\Support\ColonyRegistrationData;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ColonyOperations
{
    public static function records(string $status = 'confirmed'): Builder
    {
        return ColonyRegistration::query()->where('year', config('colonies.year'))->where('status', $status);
    }

    public static function weekdays(?string $days): string
    {
        return match ($days) {
            'MAR-JUE' => 'MJ','MIE-VIE' => 'XV',default => $days ?? '',
        };
    }

    public static function scheduled(?string $days, string $date): bool
    {
        return str_contains(self::weekdays($days), 'LMXJVSD'[Carbon::parse($date)->dayOfWeekIso - 1]);
    }

    public static function slots(ColonySeason $season, string $venue, ?string $days): array
    {
        return ($season->venue_options[$venue]['daily'] ?? false)
            ? str_split(self::weekdays($days) ?: 'LMXJVSD') : ['total'];
    }

    public static function usage(ColonySeason $season, string $venue, ?int $exclude = null, bool $reserveQueue = false): array
    {
        $used = [];
        $records = ColonyRegistration::query()->where('year', $season->year)->where('location', $venue)
            ->whereIn('status', $reserveQueue ? ['confirmed', 'waiting'] : ['confirmed'])
            ->when($exclude, fn (Builder $q) => $q->whereKeyNot($exclude));
        foreach ($records->pluck('assigned_days') as $days) {
            foreach (self::slots($season, $venue, $days) as $slot) {
                $used[$slot] = ($used[$slot] ?? 0) + 1;
            }
        }

        return $used;
    }

    public static function available(ColonySeason $season, string $venue, ?string $days, array $used): int
    {
        $busy = array_intersect_key($used, array_flip(self::slots($season, $venue, $days)));

        return max(0, $season->capacity($venue) - max([0, ...array_values($busy)]));
    }

    public static function enrollmentLocations(ColonySeason $season): array
    {
        $locations = [];
        foreach (array_unique(array_column($season->assignments(), 'location')) as $code) {
            $usage = self::usage($season, $code, null, true);
            $availability = [];
            $slots = [];
            foreach ($season->assignments() as $locality => $rule) {
                if ($rule['location'] === $code) {
                    $slots[$locality] = self::slots($season, $code, $rule['days']);
                    $availability[$locality] = self::available($season, $code, $rule['days'], $usage);
                }
            }
            $locations[$code] = ['name' => config('colonies.locations')[$code], 'schedules' => $season->schedules($code), 'hours' => $season->venue_options[$code]['hours'] ?? null, 'remaining' => max($availability), 'availability' => $availability, 'slots' => $slots, 'limits' => collect([...array_keys(ColonyRegistrationData::WEEKDAYS), 'total'])->mapWithKeys(fn (string $slot): array => [$slot => max(0, $season->capacity($code) - ($usage[$slot] ?? 0))])];
        }

        return $locations;
    }

    public static function position(ColonyRegistration $record, ColonySeason $season): int
    {
        $slots = self::slots($season, $record->location, $record->assigned_days);

        return 1 + self::records('waiting')->where('location', $record->location)->where('id', '<', $record->id)->pluck('assigned_days')
            ->filter(fn (?string $days): bool => count(array_intersect($slots, self::slots($season, $record->location, $days))) > 0)->count();
    }

    public static function change(ColonyRegistration $record, callable $callback, bool $restore = false): void
    {
        DB::connection(config('colonies.connection'))->transaction(function () use ($record, $callback, $restore): void {
            $season = ColonySeason::query()->where('year', config('colonies.year'))->lockForUpdate()->firstOrFail();
            $locked = ColonyRegistration::query()->where('year', $season->year)->lockForUpdate()->findOrFail($record->id);
            abort_unless(($locked->status === 'cancelled') === $restore, 409);
            $callback($locked, $season);
        }, 3);
    }

    public static function place(ColonyRegistration $record, ColonySeason $season, string $venue, ?string $days): void
    {
        if ($record->status === 'waiting' && self::position($record, $season) > 1) {
            throw ValidationException::withMessages(['action' => 'Primero confirmá a quienes están antes en la lista.']);
        }
        $moving = $venue !== $record->location || $days !== $record->assigned_days;
        $restore = $record->status === 'cancelled';
        $promoted = $record->status === 'waiting';
        $used = self::usage($season, $venue, $record->id, $moving || $restore);
        if (! self::available($season, $venue, $days, $used)) {
            throw ValidationException::withMessages(['action' => 'No hay cupo disponible para esa jornada.']);
        }
        $before = $record->location.' '.$record->assigned_days;
        $record->fill(['status' => 'confirmed', 'location' => $venue, 'assigned_days' => $days]);
        if ($moving) {
            $record->fill(['team' => null, 'teacher_id' => null]);
        }
        $record->save();
        if ($promoted) {
            app(MunicipalMail::class)->colonies([$record], promoted: true);
        }
        self::log($restore ? 'Reactivación' : ($moving ? 'Cambio de sede o jornada' : 'Confirmación de espera'), $record, $before.' → '.$venue.' '.$days);
    }

    public static function log(string $action, ?ColonyRegistration $record = null, ?string $details = null): void
    {
        DB::connection(config('colonies.connection'))->table('colony_events')->insert([
            'year' => config('colonies.year'), 'registration_id' => $record?->id, 'actor_id' => auth()->id(),
            'action' => $action, 'details' => $details === null ? null : encrypt($details), 'created_at' => now(),
        ]);
    }
}
