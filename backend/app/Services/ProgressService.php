<?php

namespace App\Services;

use App\Models\Course;
use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\User;

class ProgressService
{
    public function __construct(private readonly CourseAccessService $access) {}

    public function courseProgress(User $user, Course $course): array
    {
        $this->access->ensureAccess($user, $course);
        $lessonIds = Lesson::whereHas('unit', fn ($query) => $query->where('course_id', $course->id))->pluck('id');
        $progress = LessonProgress::where('user_id', $user->id)->whereIn('lesson_id', $lessonIds)->get();

        return [
            'progress' => $progress,
            'completed_count' => $progress->whereNotNull('completed_at')->count(),
            'lessons_count' => $lessonIds->count(),
        ];
    }

    public function update(User $user, Lesson $lesson, array $data): LessonProgress
    {
        $lesson->load('unit.course');
        $this->access->ensureAccess($user, $lesson->unit->course);
        $current = LessonProgress::where('user_id', $user->id)->where('lesson_id', $lesson->id)->first();

        return LessonProgress::updateOrCreate(
            ['user_id' => $user->id, 'lesson_id' => $lesson->id],
            [
                'last_position_seconds' => $data['last_position_seconds'] ?? $current?->last_position_seconds ?? 0,
                'completed_at' => array_key_exists('completed', $data)
                    ? ($data['completed'] ? now() : null)
                    : $current?->completed_at,
            ]
        );
    }
}
