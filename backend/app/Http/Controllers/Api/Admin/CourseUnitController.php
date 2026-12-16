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

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Course $course, CourseUnit $unit, CourseManagementService $service)
    {
        $service->deleteUnit($course, $unit);

        return response()->json(['message' => 'Unit deleted.']);
    }
}
