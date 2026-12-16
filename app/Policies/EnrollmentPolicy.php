<?php

namespace App\Policies;

use App\Models\Enrollment;
use App\Models\User;
use App\Services\EducationCalendar;

class EnrollmentPolicy
{
    public function view(User $user, Enrollment $enrollment): bool
    {
        return $enrollment->cycle === EducationCalendar::CYCLE
            && ($user->can('manage-education') || $this->update($user, $enrollment));
    }

    public function update(User $user, Enrollment $enrollment): bool
    {
        return $enrollment->cycle === EducationCalendar::CYCLE && $user->can('use-citizen-identity')
            && in_array($user->dni, [$enrollment->guardian_dni, $enrollment->alternate_guardian_dni], true);
    }
}
