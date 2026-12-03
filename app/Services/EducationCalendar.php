<?php

namespace App\Services;

use Carbon\CarbonImmutable;

final class EducationCalendar
{
    public const int CYCLE = 2027;

    public const string TIMEZONE = 'America/Argentina/Catamarca';

    public const string PRE_ENROLLMENT = '2026-12-14 00:00:00';

    public const string PAYMENT = '2027-02-15 00:00:00';

    public function preEnrollmentOpen(): bool
    {
        return $this->now()->gte(CarbonImmutable::parse(self::PRE_ENROLLMENT, self::TIMEZONE));
    }

    public function paymentOpen(): bool
    {
        return $this->now()->gte(CarbonImmutable::parse(self::PAYMENT, self::TIMEZONE));
    }

    private function now(): CarbonImmutable
    {
        $localDate = app()->isLocal() ? config('education.local_date') : null;

        return $localDate
            ? CarbonImmutable::parse($localDate, self::TIMEZONE)
            : now(self::TIMEZONE)->toImmutable();
    }
}
