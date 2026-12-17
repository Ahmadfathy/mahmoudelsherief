<?php

namespace App\Services;

use App\Models\Lesson;
use App\Models\LessonResource;
use App\Models\Payment;
use App\Models\User;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/**
 * The only way to read receipts, uploaded course videos and lesson resource files. They live on the
 * private_uploads disk (storage/app/private), outside the web root, so they have no public URL.
 *
 * Responses are BinaryFileResponse, which answers HTTP Range requests (206 Partial Content) and sends
 * Accept-Ranges: bytes, so a <video> can seek without downloading the whole file first.
 */
class MediaService
{
    /**
     * Where a stored path may be, newest home first. public_uploads is only a fallback for files uploaded
     * before the move to private storage that app:migrate-uploads-to-private hasn't moved yet.
     */
    private const DISKS = ['private_uploads', 'public_uploads'];

    public function __construct(private readonly CourseAccessService $access) {}

    public function lessonVideo(User $user, Lesson $lesson): BinaryFileResponse
    {
        $lesson->load('unit.course');
        $this->ensureCanWatch($user, $lesson);
        abort_unless($lesson->video_path, 404);

        return $this->inline($lesson->video_path);
    }

    public function previewLessonVideo(Lesson $lesson): BinaryFileResponse
    {
        $lesson->load('unit.course');
        abort_unless(
            $lesson->is_preview && $lesson->is_published && $lesson->unit->is_published && $lesson->unit->course->is_published,
            403,
            'This lesson is not available as a free preview.'
        );
        abort_unless($lesson->video_path, 404);

        return $this->inline($lesson->video_path);
    }

    public function lessonResource(User $user, LessonResource $resource): BinaryFileResponse
    {
        $resource->load('lesson.unit.course');
        $this->ensureCanWatch($user, $resource->lesson);
        abort_unless($resource->file_path, 404);

        return $this->download($resource->file_path, $resource->label);
    }

    public function paymentReceipt(Payment $payment): BinaryFileResponse
    {
        abort_unless($payment->receipt_path, 404);

        return $this->download($payment->receipt_path);
    }

    /** Admins manage the content, so they can always open it; students need an approved subscription. */
    private function ensureCanWatch(User $user, Lesson $lesson): void
    {
        if ($user->isAdmin()) {
            return;
        }
        $this->access->ensureAccess($user, $lesson->unit->course);
    }

    private function inline(string $path): BinaryFileResponse
    {
        return $this->privatize(response()->file($this->absolutePath($path)));
    }

    private function download(string $path, ?string $name = null): BinaryFileResponse
    {
        return $this->privatize(response()->download($this->absolutePath($path), $name ?: basename($path)));
    }

    private function absolutePath(string $path): string
    {
        $disk = $this->diskContaining($path);
        abort_unless($disk, 404);

        return $disk->path($path);
    }

    /**
     * Personal or paid content: never stored by shared caches or proxies. Set on the response object, not
     * as constructor headers: BinaryFileResponse marks itself "public" by default and would override them.
     */
    private function privatize(BinaryFileResponse $response): BinaryFileResponse
    {
        $response->setPrivate();
        $response->headers->addCacheControlDirective('no-store');
        $response->setMaxAge(0);
        $response->headers->set('X-Content-Type-Options', 'nosniff');

        return $response;
    }

    private function diskContaining(string $path): ?FilesystemAdapter
    {
        // Stored paths are relative ("payment-receipts/abc.jpg"); anything else is not ours to serve.
        if ($path === '' || str_contains($path, '..') || str_starts_with($path, '/') || str_contains($path, '\\')) {
            return null;
        }
        foreach (self::DISKS as $diskName) {
            $disk = Storage::disk($diskName);
            if ($disk->exists($path)) {
                return $disk;
            }
        }

        return null;
    }
}
