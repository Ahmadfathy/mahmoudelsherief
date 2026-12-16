<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\CourseUnit;
use App\Models\Lesson;
use App\Services\BunnyStreamService;
use App\Services\LessonService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class LessonController extends Controller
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
    public function store(Request $request, CourseUnit $unit, LessonService $service, BunnyStreamService $bunny)
    {
        $data = $this->validated($request, $unit, null, $bunny);
        $lesson = $service->create($unit, $data, $request->file('video'), $request->file('thumbnail'), $request->file('resource_files', []));

        return response()->json(['message' => 'Lesson created.', 'lesson' => $lesson], 201);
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
    public function update(Request $request, Lesson $lesson, LessonService $service, BunnyStreamService $bunny)
    {
        $data = $this->validated($request, $lesson->unit, $lesson, $bunny);

        return response()->json(['message' => 'Lesson updated.', 'lesson' => $service->update($lesson, $data, $request->file('video'), $request->file('thumbnail'), $request->file('resource_files', []))]);
    }

    public function reorder(Request $request, CourseUnit $unit, LessonService $service)
    {
        // Same rules and messages as CourseUnitController::reorder.
        $data = $request->validate([
            'lesson_ids' => ['required', 'array', 'min:1'],
            'lesson_ids.*' => ['required', 'integer', 'distinct'],
        ], [
            'lesson_ids.required' => 'ترتيب الدروس مطلوب.',
            'lesson_ids.array' => 'ترتيب الدروس غير صالح.',
            'lesson_ids.min' => 'ترتيب الدروس مطلوب.',
            'lesson_ids.*.integer' => 'ترتيب الدروس غير صالح.',
            'lesson_ids.*.distinct' => 'لا يمكن تكرار الدرس في الترتيب.',
        ]);

        return response()->json([
            'message' => 'تم حفظ ترتيب الدروس.',
            'lessons' => $service->reorder($unit, $data['lesson_ids']),
        ]);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Lesson $lesson, LessonService $service)
    {
        $service->delete($lesson);

        return response()->json(['message' => 'Lesson deleted.']);
    }

    private function validated(Request $request, CourseUnit $unit, ?Lesson $lesson, BunnyStreamService $bunny): array
    {
        $videoInput = (string) $request->input('video_url', '');
        if ($videoInput !== '' && ($request->input('video_type') === 'bunny' || str_contains($videoInput, 'mediadelivery.net'))) {
            if ($normalized = $bunny->normalizeEmbed($videoInput)) {
                $request->merge(['video_type' => 'bunny', 'video_url' => $normalized]);
            }
        }

        $data = $request->validate([
            'title' => [$lesson ? 'sometimes' : 'required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', Rule::unique('lessons', 'slug')->where('course_unit_id', $unit->id)->ignore($lesson?->id)],
            'description' => ['nullable', 'string'],
            'video_type' => ['nullable', 'in:youtube,vimeo,bunny,url,upload'],
            'video_url' => ['nullable', 'url', 'max:2000'],
            'video' => ['nullable', 'file', 'mimetypes:video/mp4,video/webm,video/quicktime', 'max:512000'],
            'thumbnail' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'duration_seconds' => ['nullable', 'integer', 'min:0'],
            'is_preview' => ['sometimes', 'boolean'],
            'is_published' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'resources' => ['sometimes', 'array'],
            'resources.*.type' => ['required', 'in:link,file'],
            'resources.*.label' => ['required', 'string', 'max:255'],
            'resources.*.url' => ['nullable', 'url', 'max:2000'],
            'resources.*.file_path' => ['nullable', 'string', 'max:1000'],
            'resources.*.sort_order' => ['sometimes', 'integer', 'min:0'],
            'resource_files' => ['sometimes', 'array', 'max:10'],
            'resource_files.*' => ['file', 'mimes:jpg,jpeg,png,webp,gif,pdf,mp3,wav,m4a,aac,ogg', 'max:20480'],
            'clear_resources' => ['sometimes', 'boolean'],
        ], [
            'video.file' => 'ملف الفيديو المرفوع غير صالح.',
            'video.mimetypes' => 'صيغة الفيديو غير مدعومة. الصيغ المسموحة: MP4 أو WebM أو MOV.',
            'video.max' => 'حجم الفيديو أكبر من المسموح. الحد الأقصى 500 ميجابايت.',
            'thumbnail.image' => 'صورة الفيديو المصغرة غير صالحة.',
            'thumbnail.mimes' => 'صيغة الصورة غير مدعومة. الصيغ المسموحة: JPG أو PNG أو WebP.',
            'thumbnail.max' => 'حجم صورة الفيديو أكبر من المسموح. الحد الأقصى 5 ميجابايت.',
            'video_url.url' => 'رابط الفيديو أو كود التضمين غير صالح.',
        ]);

        if (($data['video_type'] ?? null) === 'bunny' && ! $bunny->isEmbedUrl((string) ($data['video_url'] ?? ''))) {
            throw ValidationException::withMessages([
                'video_url' => ['استخدم كود تضمين صالحًا من Bunny Stream.'],
            ]);
        }

        return $data;
    }
}
