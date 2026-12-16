<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Services\CourseCatalogService;

class CourseController extends Controller
{
    public function index(CourseCatalogService $service)
    {
        return response()->json($service->publicCourses());
    }

    public function show(Course $course, CourseCatalogService $service)
    {
        return response()->json(['course' => $service->publicCourse($course)]);
    }
}
