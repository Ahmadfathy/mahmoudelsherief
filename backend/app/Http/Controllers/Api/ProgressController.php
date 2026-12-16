<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Models\Lesson;
use App\Services\ProgressService;
use Illuminate\Http\Request;

class ProgressController extends Controller
{
    public function show(Request $request, Course $course, ProgressService $service)
    {
        return response()->json($service->courseProgress($request->user(), $course));
    }

    public function update(Request $request, Lesson $lesson, ProgressService $service)
    {
        $data = $request->validate([
            'last_position_seconds' => ['nullable', 'integer', 'min:0'],
            'completed' => ['nullable', 'boolean'],
        ]);

        return response()->json(['progress' => $service->update($request->user(), $lesson, $data)]);
    }
}
