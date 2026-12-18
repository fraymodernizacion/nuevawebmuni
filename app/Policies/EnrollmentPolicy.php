<?php

namespace App\Policies;

use App\Models\Enrollment;
use App\Models\User;
use App\Services\EducationCalendar;
use Illuminate\Auth\Access\Response;

class EnrollmentPolicy
{
    public function view(User $user, Enrollment $enrollment): bool
    {
        return $enrollment->cycle === EducationCalendar::CYCLE
            && ($this->manage($user, $enrollment)->allowed() || $this->update($user, $enrollment));
    }

    public function manage(User $user, Enrollment $enrollment): Response
    {
        if ($enrollment->cycle !== EducationCalendar::CYCLE) {
            return Response::denyAsNotFound();
        }

        return $user->canManageEducationLevel($enrollment->level) ? Response::allow() : Response::deny();
    }

    public function update(User $user, Enrollment $enrollment): bool
    {
        return $enrollment->cycle === EducationCalendar::CYCLE && $user->can('use-citizen-identity')
            && in_array($user->dni, [$enrollment->guardian_dni, $enrollment->alternate_guardian_dni], true);
    }
}
