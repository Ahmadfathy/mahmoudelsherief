<?php

namespace App\Services;

use App\Models\Course;
use App\Models\CourseUnit;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CourseManagementService
{
    public function list(?string $search = null): LengthAwarePaginator
    {
        return Course::query()
            ->withCount(['units', 'lessons', 'subscriptions'])
            ->when($search, fn ($query) => $query->where('title', 'like', '%'.$search.'%'))
            ->orderBy('sort_order')->paginate(20);
    }

    public function details(Course $course): Course
    {
        return $course->load('units.lessons.resources');
    }

    public function create(User $admin, array $data, ?UploadedFile $cover = null): Course
    {
        $effectivePrice = $data['discounted_price'] ?? $data['price'] ?? 0;
        if ((float) $effectivePrice <= 0) {
            $data['requires_subscription'] = false;
        }
        $data['slug'] = $data['slug'] ?? (Str::slug($data['title']) ?: Str::lower(Str::random(8)));
        $data['created_by'] = $admin->id;
        if ($cover) {
            $data['cover_image'] = $cover->store('course-covers', 'public_uploads');
        }

        return Course::create($data);
    }

    public function update(Course $course, array $data, ?UploadedFile $cover = null): Course
    {
        $resultingPrice = array_key_exists('price', $data) ? (float) $data['price'] : (float) $course->price;
        $resultingDiscountedPrice = array_key_exists('discounted_price', $data) ? $data['discounted_price'] : $course->discounted_price;
        $effectivePrice = $resultingDiscountedPrice === null ? $resultingPrice : (float) $resultingDiscountedPrice;
        if ($effectivePrice <= 0) {
            $data['requires_subscription'] = false;
        }
        if ($cover) {
            if ($course->cover_image) {
                Storage::disk('public_uploads')->delete($course->cover_image);
                Storage::disk('public')->delete($course->cover_image);
            }
            $data['cover_image'] = $cover->store('course-covers', 'public_uploads');
        }
        $course->update($data);

        return $course->fresh();
    }

    public function delete(Course $course): void
    {
        $course->delete();
    }

    public function createUnit(Course $course, array $data): CourseUnit
    {
        // Appended at the end, like LessonService::create. With the default 0 a new unit would tie with
        // the first unit once units have been reordered (0..n-1).
        $data['sort_order'] ??= ((int) ($course->units()->max('sort_order') ?? -1)) + 1;

        return $course->units()->create($data);
    }

    public function updateUnit(Course $course, CourseUnit $unit, array $data): CourseUnit
    {
        abort_unless($unit->course_id === $course->id, 404);
        $unit->update($data);

        return $unit;
    }

    /**
     * Mirrors LessonService::reorder: the request must list every unit of the course exactly once, so a
     * stale list (a unit added/removed in another tab) is refused instead of half-applied.
     *
     * @param  array<int, int|string>  $unitIds
     * @return Collection<int, CourseUnit>
     */
    public function reorderUnits(Course $course, array $unitIds): Collection
    {
        return DB::transaction(function () use ($course, $unitIds): Collection {
            // Serialize reorders on the PARENT row (primary-key lock, no gap locks). Locking the child rows
            // with SELECT ... FOR UPDATE instead took gap locks on the (parent, sort_order) index, and the
            // winner's UPDATEs then deadlocked against the waiting transactions (MySQL 1213, a 500 for them).
            Course::query()->whereKey($course->id)->lockForUpdate()->firstOrFail();
            $requestedIds = collect($unitIds)->map(fn ($id) => (int) $id)->values();
            $currentIds = $course->units()->pluck('id')->map(fn ($id) => (int) $id)->values();

            if ($requestedIds->diff($currentIds)->isNotEmpty()) {
                throw ValidationException::withMessages(['unit_ids' => ['بعض الوحدات لا تنتمي إلى هذا الكورس.']]);
            }
            if ($requestedIds->count() !== $currentIds->count() || $currentIds->diff($requestedIds)->isNotEmpty()) {
                throw ValidationException::withMessages([
                    'unit_ids' => ['قائمة الوحدات تغيّرت. حدّث الصفحة وحاول مرة أخرى.'],
                ]);
            }

            $requestedIds->each(fn (int $unitId, int $index) => CourseUnit::query()
                ->whereKey($unitId)
                ->where('course_id', $course->id)
                ->update(['sort_order' => $index]));

            return $course->units()->get();
        }, attempts: 3); // a deadlock that still happens (e.g. against another write) is retried
    }

    public function deleteUnit(Course $course, CourseUnit $unit): void
    {
        abort_unless($unit->course_id === $course->id, 404);
        $unit->delete();
    }
}
