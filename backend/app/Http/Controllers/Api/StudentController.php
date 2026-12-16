<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Services\CourseCatalogService;
use Illuminate\Http\Request;

class StudentController extends Controller
{
    public function myCourses(Request $request, CourseCatalogService $service)
    {
        return response()->json(['subscriptions' => $service->studentCourses($request->user())]);
    }

    public function course(Request $request, Course $course, CourseCatalogService $service)
    {
        return response()->json(['course' => $service->studentCourse($request->user(), $course)]);
    }
}
