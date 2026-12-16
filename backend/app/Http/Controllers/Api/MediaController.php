<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Lesson;
use App\Models\LessonResource;
use App\Services\MediaService;
use Illuminate\Http\Request;

class MediaController extends Controller
{
    public function previewLessonVideo(Lesson $lesson, MediaService $service)
    {
        return $service->previewLessonVideo($lesson);
    }

    public function lessonVideo(Request $request, Lesson $lesson, MediaService $service)
    {
        return $service->lessonVideo($request->user(), $lesson);
    }

    public function lessonResource(Request $request, LessonResource $resource, MediaService $service)
    {
        return $service->lessonResource($request->user(), $resource);
    }
}
