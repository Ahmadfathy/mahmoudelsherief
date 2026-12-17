<?php

namespace App\Console\Commands;

use App\Models\Lesson;
use App\Models\LessonResource;
use App\Models\Payment;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;
use Throwable;

/**
 * One-time move of private files out of the web root: public/uploads → storage/app/private.
 *
 * Stored paths are relative ("payment-receipts/abc.jpg") and keep the same value on the new disk, so no
 * database row changes. The whole folder of each private kind is moved, including files no row points to.
 * Safe to run again: a file already on the private disk is left alone; each file is copied, checked by
 * size and only then deleted from the public folder.
 */
class MigrateUploadsToPrivate extends Command
{
    protected $signature = 'app:migrate-uploads-to-private {--dry-run : List what would move without changing anything}';

    protected $aliases = ['app:migrate-receipts-to-private'];

    protected $description = 'Move payment receipts, uploaded course videos and lesson resource files from public/uploads to private storage';

    /** Folders on the public_uploads disk that must never be publicly reachable. */
    private const PRIVATE_FOLDERS = ['payment-receipts', 'course-videos', 'lesson-resources'];

    public function handle(): int
    {
        $public = Storage::disk('public_uploads');
        $private = Storage::disk('private_uploads');
        $dryRun = (bool) $this->option('dry-run');
        $failed = 0;

        foreach (self::PRIVATE_FOLDERS as $folder) {
            $moved = $skipped = 0;
            foreach ($public->allFiles($folder) as $path) {
                if ($private->exists($path) && $private->size($path) === $public->size($path)) {
                    // Copied by an earlier interrupted run: only the public copy is left to remove.
                    $dryRun || $public->delete($path);
                    $skipped++;

                    continue;
                }
                if ($dryRun) {
                    $this->line("  would move {$path}");
                    $moved++;

                    continue;
                }
                try {
                    $stream = $public->readStream($path);
                    $private->writeStream($path, $stream);
                    if (is_resource($stream)) {
                        fclose($stream);
                    }
                    if (! $private->exists($path) || $private->size($path) !== $public->size($path)) {
                        throw new \RuntimeException('size mismatch after copy');
                    }
                    $public->delete($path);
                    $moved++;
                } catch (Throwable $e) {
                    $failed++;
                    $this->error("  failed {$path}: {$e->getMessage()} (left in place)");
                }
            }
            $this->info(sprintf('%s: %d %s, %d already private', $folder, $moved, $dryRun ? 'to move' : 'moved', $skipped));
        }

        $this->reportMissingFiles($private);

        if ($failed > 0) {
            $this->error("{$failed} file(s) could not be moved; run the command again.");

            return self::FAILURE;
        }

        return self::SUCCESS;
    }

    /** Rows whose file is on neither disk would 404 for students and admins; list them for follow-up. */
    private function reportMissingFiles($private): void
    {
        $public = Storage::disk('public_uploads');
        $missing = collect()
            ->merge(Payment::query()->whereNotNull('receipt_path')->pluck('receipt_path', 'id')->map(fn ($p, $id) => "payment #{$id}: {$p}"))
            ->merge(Lesson::query()->whereNotNull('video_path')->pluck('video_path', 'id')->map(fn ($p, $id) => "lesson #{$id}: {$p}"))
            ->merge(LessonResource::query()->whereNotNull('file_path')->pluck('file_path', 'id')->map(fn ($p, $id) => "resource #{$id}: {$p}"))
            ->filter(function (string $label) use ($private, $public) {
                $path = substr($label, strpos($label, ': ') + 2);

                return ! $private->exists($path) && ! $public->exists($path);
            })
            ->values();

        if ($missing->isEmpty()) {
            $this->info('Every receipt, video and resource row points to an existing file.');

            return;
        }
        $this->warn("{$missing->count()} row(s) point to a file that exists on neither disk:");
        $missing->each(fn (string $label) => $this->line("  {$label}"));
    }
}
