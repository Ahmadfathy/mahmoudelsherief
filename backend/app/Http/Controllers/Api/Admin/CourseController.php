<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Services\CourseManagementService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

class CourseController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request, CourseManagementService $service)
    {
        return response()->json($service->list($request->string('search')->toString() ?: null));
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request, CourseManagementService $service)
    {
        $data = $this->validated($request);
        $course = $service->create($request->user(), $data, $request->file('cover_image'));

        return response()->json(['message' => 'Course created.', 'course' => $course], 201);
    }

    /**
     * Display the specified resource.
     */
    public function show(Course $course, CourseManagementService $service)
    {
        return response()->json(['course' => $service->details($course)]);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, Course $course, CourseManagementService $service)
    {
        $data = $this->validated($request, $course);

        return response()->json(['message' => 'Course updated.', 'course' => $service->update($course, $data, $request->file('cover_image'))]);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Course $course, CourseManagementService $service)
    {
        $service->delete($course);

        return response()->json(['message' => 'Course deleted.']);
    }

    private function validated(Request $request, ?Course $course = null): array
    {
        $validator = Validator::make($request->all(), [
            'title' => [$course ? 'sometimes' : 'required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', Rule::unique('courses', 'slug')->ignore($course?->id)],
            'subtitle' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'cover_image' => ['nullable', 'image', 'max:5120'],
            'price' => ['nullable', 'numeric', 'min:0'],
            'discounted_price' => ['nullable', 'numeric', 'min:0'],
            'currency' => ['sometimes', 'in:EGP'],
            'requires_subscription' => ['sometimes', 'boolean'],
            'is_published' => ['sometimes', 'boolean'],
            'instructor_name' => ['nullable', 'string', 'max:255'],
            'instructor_title' => ['nullable', 'string', 'max:255'],
            'instructor_bio' => ['nullable', 'string'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ]);

        $validator->after(function ($validator) use ($request, $course) {
            $price = $request->exists('price') ? (float) $request->input('price') : (float) ($course?->price ?? 0);
            $discountedPrice = $request->exists('discounted_price')
                ? $request->input('discounted_price')
                : $course?->discounted_price;

            if ($discountedPrice !== null && $discountedPrice !== '' && (float) $discountedPrice >= $price) {
                $validator->errors()->add('discounted_price', 'السعر بعد الخصم يجب أن يكون أقل من السعر الأصلي.');
            }
        });

        return $validator->validate();
    }
}
