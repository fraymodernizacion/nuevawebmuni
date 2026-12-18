<?php

namespace App\Services;

use App\Models\Enrollment;
use Illuminate\Support\Facades\DB;
use stdClass;

/**
 * @phpstan-type Counts array{total: int, preRegistered: int, pending: int, payments: int, review: int}
 * @phpstan-type Course array{grade: int, total: int, preRegistered: int, pending: int, payments: int, review: int, modalities: array<string, int>|stdClass}
 * @phpstan-type Capacity array{code: string, label: string, reserved: int, available: int, limit: int}
 */
final class EnrollmentOverview
{
    private const array EMPTY_COUNTS = ['total' => 0, 'preRegistered' => 0, 'pending' => 0, 'payments' => 0, 'review' => 0];

    /**
     * @param  list<string>|null  $allowedLevels
     * @return array{totals: Counts, levels: array<string, array{totals: Counts, courses: list<Course>}>, capacities: list<Capacity>}
     */
    public function forCycle(int $cycle, ?array $allowedLevels = null): array
    {
        $groups = Enrollment::query()->where('cycle', $cycle)->withinLevels($allowedLevels)
            ->groupBy('level', 'grade', 'modality')->select('level', 'grade', 'modality')
            ->selectRaw('COUNT(*) AS entries, COUNT(modality_chosen_at) AS confirmed')
            ->selectRaw('SUM(CASE WHEN submitted_at IS NOT NULL THEN 1 ELSE 0 END) AS sent')
            ->selectRaw('SUM(CASE WHEN payment_path IS NOT NULL THEN 1 ELSE 0 END) AS payments')
            ->get();
        $totals = self::EMPTY_COUNTS;
        $courses = [];

        foreach ($groups as $group) {
            $entries = (int) $group->getAttribute('entries');
            $sent = (int) $group->getAttribute('sent');
            $counts = [
                'total' => $entries,
                'preRegistered' => $sent,
                'pending' => $entries - $sent,
                'payments' => (int) $group->getAttribute('payments'),
                'review' => $group->hasAcademicReview() ? $entries : 0,
            ];
            $totals = $this->addCounts($totals, $counts);
            if ($group->course() === null) {
                continue;
            }

            $key = "{$group->level}:{$group->grade}";
            $courses[$key]['counts'] = $this->addCounts($courses[$key]['counts'] ?? self::EMPTY_COUNTS, $counts);
            $assigned = $group->isFirstYear() ? (int) $group->getAttribute('confirmed') : $entries;
            if ($assigned > 0 && isset(Enrollment::MODALITIES[$group->modality])) {
                $courses[$key]['modalities'][$group->modality] = $assigned;
            }
        }

        $levels = [];
        foreach (Enrollment::GRADES as $level => $grades) {
            if ($allowedLevels !== null && ! in_array($level, $allowedLevels, true)) {
                continue;
            }
            $levelTotals = self::EMPTY_COUNTS;
            $rows = [];
            foreach ($grades as $grade) {
                $course = $courses["{$level}:{$grade}"] ?? [];
                $counts = $course['counts'] ?? self::EMPTY_COUNTS;
                $levelTotals = $this->addCounts($levelTotals, $counts);
                $rows[] = [
                    'grade' => $grade,
                    ...$counts,
                    'modalities' => $course['modalities'] ?? (object) [],
                ];
            }
            $levels[$level] = ['totals' => $levelTotals, 'courses' => $rows];
        }

        if ($allowedLevels !== null && ! in_array('secundario', $allowedLevels, true)) {
            return ['totals' => $totals, 'levels' => $levels, 'capacities' => []];
        }

        $reserved = DB::table('modality_quotas')->where('cycle', $cycle)->pluck('reserved', 'modality');
        $capacities = [];
        foreach (Enrollment::MODALITIES as $modality => $label) {
            $occupied = (int) ($reserved[$modality] ?? 0);
            $capacities[] = [
                'code' => $modality, 'label' => $label, 'reserved' => $occupied,
                'available' => Enrollment::CAPACITY - $occupied, 'limit' => Enrollment::CAPACITY,
            ];
        }

        return ['totals' => $totals, 'levels' => $levels, 'capacities' => $capacities];
    }

    /**
     * @param  Counts  $totals
     * @param  Counts  $counts
     * @return Counts
     */
    private function addCounts(array $totals, array $counts): array
    {
        foreach ($counts as $metric => $count) {
            $totals[$metric] += $count;
        }

        return $totals;
    }
}
