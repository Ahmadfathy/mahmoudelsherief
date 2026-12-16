<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Models\CourseUnit;
use App\Services\CourseManagementService;
use Illuminate\Http\Request;

class CourseUnitController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        //
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request, Course $course, CourseManagementService $service)
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'is_published' => ['sometimes', 'boolean'],
        ]);
        $unit = $service->createUnit($course, $data);

        return response()->json(['message' => 'Unit created.', 'unit' => $unit], 201);
    }

    /**
     * Display the specified resource.
     */
    public function show(string $id)
    {
        //
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, Course $course, CourseUnit $unit, CourseManagementService $service)
    {
        $data = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'is_published' => ['sometimes', 'boolean'],
        ]);
        $unit = $service->updateUnit($course, $unit, $data);

        return response()->json(['message' => 'Unit updated.', 'unit' => $unit]);
    }

    /** Same contract as lessons reorder: the full list of the course's unit ids, in the new order. */
    public function reorder(Request $request, Course $course, CourseManagementService $service)
    {
        $data = $request->validate([
            'unit_ids' => ['required', 'array', 'min:1'],
            'unit_ids.*' => ['required', 'integer', 'distinct'],
        ], [
            'unit_ids.required' => 'ترتيب الوحدات مطلوب.',
            'unit_ids.array' => 'ترتيب الوحدات غير صالح.',
            'unit_ids.min' => 'ترتيب الوحدات مطلوب.',
            'unit_ids.*.integer' => 'ترتيب الوحدات غير صالح.',
            'unit_ids.*.distinct' => 'لا يمكن تكرار الوحدة في الترتيب.',
        ]);

        return response()->json([
            'message' => 'تم حفظ ترتيب الوحدات.',
            'units' => $service->reorderUnits($course, $data['unit_ids']),
        ]);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Course $course, CourseUnit $unit, CourseManagementService $service)
    {
        $service->deleteUnit($course, $unit);

        return response()->json(['message' => 'Unit deleted.']);
    }
}
