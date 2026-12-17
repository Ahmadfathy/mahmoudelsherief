<?php

namespace App\Services;

use App\Models\CourseUnit;
use App\Models\Lesson;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class LessonService
{
    public function create(CourseUnit $unit, array $data, ?UploadedFile $video = null, ?UploadedFile $thumbnail = null, array $resourceFiles = []): Lesson
    {
        return DB::transaction(function () use ($unit, $data, $video, $thumbnail, $resourceFiles) {
            $resources = $data['resources'] ?? [];
            unset($data['resources'], $data['resource_files'], $data['clear_resources']);
            $data['slug'] = $data['slug'] ?? (Str::slug($data['title']) ?: Str::lower(Str::random(8)));
            $data['sort_order'] ??= ((int) ($unit->lessons()->max('sort_order') ?? -1)) + 1;
            if ($video) {
                $data['video_path'] = $video->store('course-videos', 'private_uploads');
                $data['video_original_name'] = $video->getClientOriginalName();
                $data['video_type'] = 'upload';
                $data['video_url'] = null;
            }
            if ($thumbnail) {
                $data['thumbnail_image'] = $thumbnail->store('lesson-thumbnails', 'public_uploads');
            }
            $lesson = $unit->lessons()->create($data);
            $this->syncResources($lesson, $resources, $resourceFiles);

            return $lesson->load('resources');
        });
    }

    public function update(Lesson $lesson, array $data, ?UploadedFile $video = null, ?UploadedFile $thumbnail = null, array $resourceFiles = []): Lesson
    {
        return DB::transaction(function () use ($lesson, $data, $video, $thumbnail, $resourceFiles) {
            $hasResources = array_key_exists('resources', $data) || ! empty($data['clear_resources']) || count($resourceFiles) > 0;
            $resources = $data['resources'] ?? [];
            unset($data['resources'], $data['resource_files'], $data['clear_resources']);
            if ($video) {
                if ($lesson->video_path) {
                    $this->deleteUploadedFile($lesson->video_path);
                }
                $data['video_path'] = $video->store('course-videos', 'private_uploads');
                $data['video_original_name'] = $video->getClientOriginalName();
                $data['video_type'] = 'upload';
                $data['video_url'] = null;
            } elseif (array_key_exists('video_url', $data) && $data['video_url']) {
                if ($lesson->video_path) {
                    $this->deleteUploadedFile($lesson->video_path);
                }
                $data['video_path'] = null;
                $data['video_original_name'] = null;
            }
            if ($thumbnail) {
                $this->deleteUploadedFile($lesson->thumbnail_image);
                $data['thumbnail_image'] = $thumbnail->store('lesson-thumbnails', 'public_uploads');
            }
            $lesson->update($data);
            if ($hasResources) {
                $this->syncResources($lesson, $resources, $resourceFiles);
            }

            return $lesson->fresh()->load('resources');
        });
    }

    public function delete(Lesson $lesson): void
    {
        if ($lesson->video_path) {
            $this->deleteUploadedFile($lesson->video_path);
        }
        $this->deleteUploadedFile($lesson->thumbnail_image);
        $lesson->resources()
            ->whereNotNull('file_path')
            ->pluck('file_path')
            ->each(fn (string $path) => $this->deleteUploadedFile($path));
        $lesson->delete();
    }

    /**
     * Same contract as CourseManagementService::reorderUnits: the request must list every lesson of the
     * unit exactly once, so a stale list (a lesson added/removed in another tab) is refused instead of
     * half-applied. The check and the update run in one transaction, on locked rows.
     *
     * @param  array<int, int|string>  $lessonIds
     */
    public function reorder(CourseUnit $unit, array $lessonIds)
    {
        return DB::transaction(function () use ($unit, $lessonIds) {
            // Serialize reorders on the PARENT row (primary-key lock, no gap locks). Locking the child rows
            // with SELECT ... FOR UPDATE instead took gap locks on the (parent, sort_order) index, and the
            // winner's UPDATEs then deadlocked against the waiting transactions (MySQL 1213, a 500 for them).
            CourseUnit::query()->whereKey($unit->id)->lockForUpdate()->firstOrFail();
            $requestedIds = collect($lessonIds)->map(fn ($id) => (int) $id)->values();
            $currentIds = $unit->lessons()->pluck('id')->map(fn ($id) => (int) $id)->values();

            if ($requestedIds->diff($currentIds)->isNotEmpty()) {
                throw ValidationException::withMessages(['lesson_ids' => ['بعض الدروس لا تنتمي إلى هذه الوحدة.']]);
            }
            if ($requestedIds->count() !== $currentIds->count() || $currentIds->diff($requestedIds)->isNotEmpty()) {
                throw ValidationException::withMessages([
                    'lesson_ids' => ['قائمة الدروس تغيّرت. حدّث الصفحة وحاول مرة أخرى.'],
                ]);
            }

            $requestedIds->each(fn (int $lessonId, int $index) => Lesson::query()
                ->whereKey($lessonId)
                ->where('course_unit_id', $unit->id)
                ->update(['sort_order' => $index]));

            return $unit->lessons()->with('resources')->get();
        }, attempts: 3); // a deadlock that still happens (e.g. against another write) is retried
    }

    private function syncResources(Lesson $lesson, array $resources, array $resourceFiles = []): void
    {
        $keptPaths = collect($resources)->pluck('file_path')->filter();
        $lesson->resources()
            ->whereNotNull('file_path')
            ->pluck('file_path')
            ->reject(fn (string $path) => $keptPaths->contains($path))
            ->each(fn (string $path) => $this->deleteUploadedFile($path));

        $lesson->resources()->delete();
        foreach ($resources as $resource) {
            $lesson->resources()->create($resource);
        }

        $sortOrder = count($resources);
        foreach ($resourceFiles as $file) {
            $lesson->resources()->create([
                'type' => 'file',
                'label' => $file->getClientOriginalName(),
                'file_path' => $file->store('lesson-resources', 'private_uploads'),
                'sort_order' => $sortOrder++,
            ]);
        }
    }

    private function deleteUploadedFile(?string $path): void
    {
        if (! $path) {
            return;
        }

        // Paths are relative and the same on every disk, so delete wherever the file lives: private (current
        // home of videos/resources), public (thumbnails, and files not yet moved by app:migrate-uploads-to-private).
        Storage::disk('private_uploads')->delete($path);
        Storage::disk('public_uploads')->delete($path);
    }
}
