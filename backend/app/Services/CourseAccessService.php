<?php

namespace App\Services;

use App\Models\Course;
use App\Models\Subscription;
use App\Models\User;

class CourseAccessService
{
    public function hasAccess(User $user, Course $course): bool
    {
        if (! $course->requires_subscription) {
            return true;
        }

        return Subscription::query()
            ->where('user_id', $user->id)
            ->where('course_id', $course->id)
            ->where('status', 'approved')
            ->where(fn ($query) => $query->whereNull('starts_at')->orWhere('starts_at', '<=', now()))
            ->where(fn ($query) => $query->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->exists();
    }

    public function ensureAccess(User $user, Course $course): void
    {
        abort_unless($this->hasAccess($user, $course), 403, 'You do not have access to this course.');
    }
}
