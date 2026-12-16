<?php

namespace App\Services;

use App\Models\Enrollment;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;

final class EnrollmentHistory
{
    /** @param array<string, mixed> $details */
    public static function record(Enrollment $entry, string $action, array $details = []): void
    {
        DB::table('enrollment_history')->insert([
            'enrollment_id' => $entry->id,
            'actor_id' => auth()->id(),
            'actor' => auth()->user()?->name ?? 'Sistema',
            'action' => $action,
            'details' => Crypt::encryptString(json_encode($details, JSON_THROW_ON_ERROR)),
            'created_at' => now(),
        ]);
    }

    /** @return array<string, mixed> */
    public static function present(object $event): array
    {
        return [
            'id' => $event->id,
            'student' => $event->student_name,
            'reference' => $event->reference,
            'actor' => $event->actor,
            'action' => $event->action,
            'date' => CarbonImmutable::parse($event->created_at)->timezone(EducationCalendar::TIMEZONE)->format('d/m/Y H:i'),
            'details' => json_decode(Crypt::decryptString($event->details), true, flags: JSON_THROW_ON_ERROR),
        ];
    }
}
