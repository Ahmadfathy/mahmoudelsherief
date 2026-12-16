<?php

namespace App\Services;

use App\Models\Lesson;
use App\Models\LessonResource;
use App\Models\Payment;
use App\Models\User;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MediaService
{
    public function __construct(private readonly CourseAccessService $access) {}

    public function lessonVideo(User $user, Lesson $lesson): StreamedResponse
    {
        $lesson->load('unit.course');
        $this->access->ensureAccess($user, $lesson->unit->course);
        abort_unless($lesson->video_path, 404);
        $disk = $this->diskContaining($lesson->video_path);
        abort_unless($disk, 404);

        return $disk->response($lesson->video_path);
    }

    public function previewLessonVideo(Lesson $lesson): StreamedResponse
    {
        $lesson->load('unit.course');
        abort_unless(
            $lesson->is_preview && $lesson->is_published && $lesson->unit->is_published && $lesson->unit->course->is_published,
            403,
            'This lesson is not available as a free preview.'
        );
        abort_unless($lesson->video_path, 404);
        $disk = $this->diskContaining($lesson->video_path);
        abort_unless($disk, 404);

        return $disk->response($lesson->video_path);
    }

    public function lessonResource(User $user, LessonResource $resource): StreamedResponse
    {
        $resource->load('lesson.unit.course');
        $this->access->ensureAccess($user, $resource->lesson->unit->course);
        abort_unless($resource->file_path, 404);
        $disk = $this->diskContaining($resource->file_path);
        abort_unless($disk, 404);

        return $disk->download($resource->file_path, $resource->label);
    }

    public function paymentReceipt(Payment $payment): StreamedResponse
    {
        abort_unless($payment->receipt_path, 404);
        $disk = $this->diskContaining($payment->receipt_path);
        abort_unless($disk, 404);

        return $disk->download($payment->receipt_path);
    }

    private function diskContaining(string $path): ?FilesystemAdapter
    {
        foreach (['public_uploads', 'local'] as $diskName) {
            $disk = Storage::disk($diskName);
            if ($disk->exists($path)) {
                return $disk;
            }
        }

        return null;
    }
}
