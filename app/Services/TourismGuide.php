<?php

namespace App\Services;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;

class TourismGuide
{
    public const array SECTIONS = [
        'places' => 'places',
        'events' => 'events',
        'audioguides' => 'audioguides',
        'site-config' => 'config',
    ];

    /** @return array<string,mixed> */
    public function section(string $section): array
    {
        $record = DB::table('tourism_revisions')->where('section', $section)->latest('id')->first();

        return [
            self::SECTIONS[$section] => $record
                ? json_decode($record->payload, true, flags: JSON_THROW_ON_ERROR)
                : $this->snapshot($section),
            'revisionTimestamp' => $record ? (int) $record->recorded_at : 0,
        ];
    }

    /** @param array<array-key,mixed> $data */
    public function save(string $section, array $data, int $baseRevision): int
    {
        return DB::transaction(function () use ($section, $data, $baseRevision): int {
            $latest = DB::table('tourism_revisions')->where('section', $section)->latest('id')->lockForUpdate()->first();
            abort_if((int) ($latest->recorded_at ?? 0) !== $baseRevision, 409);
            $timestamp = max(now()->getTimestampMs(), $baseRevision + 1);
            DB::table('tourism_revisions')->insert([
                'section' => $section,
                'payload' => json_encode($data, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE),
                'recorded_at' => $timestamp,
            ]);

            return $timestamp;
        }, 3);
    }

    /** @return array<array-key,mixed> */
    private function snapshot(string $section): array
    {
        $filename = str_replace('-', '_', $section);

        return json_decode(File::get(resource_path("tourism/data/{$filename}.json")), true, flags: JSON_THROW_ON_ERROR);
    }

    /** @return array<string,mixed> */
    public function statistics(): array
    {
        $now = CarbonImmutable::now('America/Argentina/Buenos_Aires');
        $visits = DB::table('tourism_visits')->where('type', 'visit');
        $devices = (clone $visits)->selectRaw('device, count(*) as total')->groupBy('device')->pluck('total', 'device');
        $first = (clone $visits)->min('created_at');
        $last = (clone $visits)->max('created_at');
        $recent = DB::table('tourism_visits')->whereIn('type', ['visit', 'place_view'])
            ->where('created_at', '>=', $now->subDays(13)->startOfDay()->utc()->toDateTimeString())
            ->get(['type', 'created_at'])
            ->groupBy(fn (object $event): string => CarbonImmutable::parse($event->created_at, 'UTC')->setTimezone($now->timezone)->toDateString());
        $daily = collect(range(13, 0))->map(function (int $offset) use ($recent, $now): array {
            $day = $now->subDays($offset);
            $dates = $recent->get($day->toDateString(), collect());

            return [
                'date' => $day->toDateString(),
                'label' => $day->locale('es')->isoFormat('D MMM'),
                'visits' => $dates->where('type', 'visit')->count(),
                'placeViews' => $dates->where('type', 'place_view')->count(),
            ];
        });
        $top = fn (string $type) => DB::table('tourism_visits')->where('type', $type)->whereNotNull('target')
            ->selectRaw('target as id, COALESCE(MAX(label), target) as label, count(*) as count')
            ->groupBy('target')->orderByDesc('count')->limit(10)->get();

        return [
            'totalVisits' => (clone $visits)->count(),
            'todayVisits' => $daily->last()['visits'],
            'last7DaysVisits' => (clone $visits)->where('created_at', '>=', $now->subDays(7)->utc()->toDateTimeString())->count(),
            'last30DaysVisits' => (clone $visits)->where('created_at', '>=', $now->subDays(30)->utc()->toDateTimeString())->count(),
            'totalPlaceViews' => DB::table('tourism_visits')->where('type', 'place_view')->count(),
            'totalSectionClicks' => DB::table('tourism_visits')->where('type', 'section')->count(),
            'firstVisitAt' => $first ? CarbonImmutable::parse($first, 'UTC')->toIso8601String() : null,
            'lastVisitAt' => $last ? CarbonImmutable::parse($last, 'UTC')->toIso8601String() : null,
            'devices' => ['mobile' => (int) $devices->get('mobile', 0), 'desktop' => (int) $devices->get('desktop', 0)],
            'dailyVisits' => $daily,
            'topSections' => $top('section'),
            'topPlaces' => $top('place_view'),
            'generatedAt' => $now->toIso8601String(),
        ];
    }
}
