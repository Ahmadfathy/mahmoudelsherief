<?php

namespace App\Services;

use App\Models\Course;
use App\Models\CourseUnit;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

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
        return $course->units()->create($data);
    }

    public function updateUnit(Course $course, CourseUnit $unit, array $data): CourseUnit
    {
        abort_unless($unit->course_id === $course->id, 404);
        $unit->update($data);

        return $unit;
    }

    public function deleteUnit(Course $course, CourseUnit $unit): void
    {
        abort_unless($unit->course_id === $course->id, 404);
        $unit->delete();
    }
}
