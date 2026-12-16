<?php

namespace App\Services;

use App\Models\Course;
use App\Models\Subscription;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;

class CourseCatalogService
{
    public function __construct(
        private readonly CourseAccessService $access,
        private readonly BunnyStreamService $bunnyStream,
    ) {}

    public function publicCourses(): LengthAwarePaginator
    {
        return Course::query()
            ->where('is_published', true)
            ->withCount(['units', 'lessons'])
            ->orderBy('sort_order')
            ->paginate(12);
    }

    public function publicCourse(Course $course): Course
    {
        abort_unless($course->is_published, 404);
        $lessonColumns = ['id', 'course_unit_id', 'title', 'slug', 'description', 'thumbnail_image', 'duration_seconds', 'is_preview', 'sort_order', 'video_type', 'video_url'];
        $course->load(['units' => fn ($query) => $query->where('is_published', true)->with([
            'lessons' => fn ($lessons) => $lessons->where('is_published', true)
                ->select($lessonColumns),
        ])]);

        if ($course->requires_subscription) {
            $course->units->each(fn ($unit) => $unit->lessons->each(
                fn ($lesson) => $lesson->is_preview ?: $lesson->makeHidden(['video_type', 'video_url'])
            ));
        }

        $this->signBunnyVideos($course);

        return $course;
    }

    public function studentCourses(User $user): Collection
    {
        return Subscription::query()
            ->where('user_id', $user->id)
            ->where('status', 'approved')
            ->where(fn ($query) => $query->whereNull('starts_at')->orWhere('starts_at', '<=', now()))
            ->where(fn ($query) => $query->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->with('course')
            ->latest('approved_at')
            ->get();
    }

    public function studentCourse(User $user, Course $course): Course
    {
        abort_unless($course->is_published, 404);
        $this->access->ensureAccess($user, $course);
        $course->load(['units' => fn ($query) => $query->where('is_published', true)->with([
            'lessons' => fn ($lessons) => $lessons->where('is_published', true)->with('resources'),
        ])]);

        $this->signBunnyVideos($course);

        return $course;
    }

    private function signBunnyVideos(Course $course): void
    {
        $course->units->each(fn ($unit) => $unit->lessons->each(function ($lesson): void {
            if ($lesson->video_type === 'bunny' && $lesson->video_url) {
                $lesson->video_url = $this->bunnyStream->signedEmbedUrl($lesson->video_url);
            }
        }));
    }
}
