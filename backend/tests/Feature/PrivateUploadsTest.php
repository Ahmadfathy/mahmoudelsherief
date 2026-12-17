<?php

namespace Tests\Feature;

use App\Models\Course;
use App\Models\Lesson;
use App\Models\LessonResource;
use App\Models\Payment;
use App\Models\Subscription;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Receipts, uploaded course videos and resource files live on private storage and are served only after an auth check. */
class PrivateUploadsTest extends TestCase
{
    use RefreshDatabase;

    private Course $course;

    private Lesson $lesson;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('private_uploads');
        Storage::fake('public_uploads');

        $this->course = Course::create([
            'title' => 'Paid', 'slug' => 'paid', 'price' => 999, 'is_published' => true, 'requires_subscription' => true,
        ]);
        $unit = $this->course->units()->create(['title' => 'Unit', 'sort_order' => 0, 'is_published' => true]);
        $this->lesson = $unit->lessons()->create([
            'title' => 'Locked', 'slug' => 'locked', 'video_type' => 'upload',
            'video_path' => 'course-videos/locked.mp4', 'is_published' => true,
        ]);
        Storage::disk('private_uploads')->put('course-videos/locked.mp4', str_repeat('0123456789', 100)); // 1000 bytes
    }

    private function student(bool $enrolled = false): User
    {
        $student = User::factory()->create(['role' => 'student']);
        if ($enrolled) {
            Subscription::create(['user_id' => $student->id, 'course_id' => $this->course->id, 'status' => 'approved', 'approved_at' => now()]);
        }

        return $student;
    }

    private function actAs(User $user): void
    {
        Sanctum::actingAs($user, ['role:'.$user->role]);
    }

    private function submitReceipt(User $student): Payment
    {
        $this->actAs($student);
        $this->post('/api/v1/payments', [
            'course_id' => $this->course->id,
            'method' => 'instapay',
            'sender_phone' => '01012345678',
            'receipt' => UploadedFile::fake()->image('receipt.jpg'),
        ], ['Accept' => 'application/json'])->assertCreated();

        return Payment::query()->latest('id')->firstOrFail();
    }

    // ---------- 1) Payment receipts ----------

    public function test_new_receipt_is_stored_on_private_disk_only(): void
    {
        $payment = $this->submitReceipt($this->student());

        $this->assertStringStartsWith('payment-receipts/', $payment->receipt_path);
        Storage::disk('private_uploads')->assertExists($payment->receipt_path);
        Storage::disk('public_uploads')->assertMissing($payment->receipt_path);
    }

    public function test_receipt_endpoint_admin_ok_student_forbidden_guest_unauthorized(): void
    {
        $payment = $this->submitReceipt($this->student());
        $url = "/api/v1/admin/payments/{$payment->id}/receipt";

        $this->app['auth']->forgetGuards();
        $this->getJson($url)->assertUnauthorized();

        $this->actAs($this->student());
        $this->getJson($url)->assertForbidden();

        $this->actAs(User::factory()->create(['role' => 'admin']));
        $response = $this->get($url)->assertOk();
        $this->assertStringContainsString('private', (string) $response->headers->get('Cache-Control'));
        $this->assertStringContainsString('no-store', (string) $response->headers->get('Cache-Control'));
        $this->assertSame('nosniff', $response->headers->get('X-Content-Type-Options'));
    }

    public function test_no_api_response_contains_a_receipt_url(): void
    {
        $student = $this->student();
        $payment = $this->submitReceipt($student);

        $this->actAs($student);
        $mine = $this->getJson('/api/v1/payments')->assertOk()->getContent();
        $this->actAs(User::factory()->create(['role' => 'admin']));
        $admin = $this->getJson('/api/v1/admin/payments')->assertOk()->getContent();

        foreach ([$mine, $admin] as $body) {
            $this->assertStringNotContainsString('/uploads/', $body);
            $this->assertDoesNotMatchRegularExpression('/"receipt[a-z_]*":"https?:/', $body); // a path, never a link
        }
        $this->assertNotNull($payment->receipt_path);
    }

    public function test_legacy_receipt_still_on_public_disk_is_served_until_migrated(): void
    {
        $payment = $this->submitReceipt($this->student());
        Storage::disk('public_uploads')->put($payment->receipt_path, Storage::disk('private_uploads')->get($payment->receipt_path));
        Storage::disk('private_uploads')->delete($payment->receipt_path);

        $this->actAs(User::factory()->create(['role' => 'admin']));
        $this->get("/api/v1/admin/payments/{$payment->id}/receipt")->assertOk();
    }

    // ---------- 2) Course videos ----------

    public function test_enrolled_student_streams_video(): void
    {
        $this->actAs($this->student(enrolled: true));

        $response = $this->get("/api/v1/lessons/{$this->lesson->id}/video")->assertOk();
        $this->assertSame('bytes', $response->headers->get('Accept-Ranges'));
        $this->assertSame('1000', $response->headers->get('Content-Length'));
    }

    public function test_video_supports_range_requests_for_seeking(): void
    {
        $this->actAs($this->student(enrolled: true));

        $response = $this->get("/api/v1/lessons/{$this->lesson->id}/video", ['Range' => 'bytes=100-199']);
        $response->assertStatus(206);
        $this->assertSame('bytes 100-199/1000', $response->headers->get('Content-Range'));
        $this->assertSame('100', $response->headers->get('Content-Length'));
    }

    public function test_non_enrolled_student_is_forbidden(): void
    {
        $this->actAs($this->student());

        $this->getJson("/api/v1/lessons/{$this->lesson->id}/video")->assertForbidden();
    }

    public function test_pending_or_rejected_subscription_is_forbidden(): void
    {
        $student = $this->student();
        Subscription::create(['user_id' => $student->id, 'course_id' => $this->course->id, 'status' => 'pending']);
        $this->actAs($student);

        $this->getJson("/api/v1/lessons/{$this->lesson->id}/video")->assertForbidden();
    }

    public function test_admin_streams_video_without_subscription(): void
    {
        $this->actAs(User::factory()->create(['role' => 'admin']));

        $this->get("/api/v1/lessons/{$this->lesson->id}/video")->assertOk();
    }

    public function test_guest_is_unauthorized(): void
    {
        $this->getJson("/api/v1/lessons/{$this->lesson->id}/video")->assertUnauthorized();
    }

    public function test_admin_upload_stores_video_privately(): void
    {
        $this->actAs(User::factory()->create(['role' => 'admin']));
        $unit = $this->course->units()->first();

        $response = $this->post("/api/v1/admin/units/{$unit->id}/lessons", [
            'title' => 'New',
            'video_type' => 'upload',
            'video' => UploadedFile::fake()->create('clip.mp4', 200, 'video/mp4'),
            'is_published' => '1',
        ], ['Accept' => 'application/json'])->assertCreated();

        $path = $response->json('lesson.video_path');
        $this->assertStringStartsWith('course-videos/', $path);
        Storage::disk('private_uploads')->assertExists($path);
        Storage::disk('public_uploads')->assertMissing($path);
    }

    public function test_resource_download_follows_the_same_rules(): void
    {
        Storage::disk('private_uploads')->put('lesson-resources/notes.pdf', '%PDF-1.4 notes');
        $resource = LessonResource::create([
            'lesson_id' => $this->lesson->id, 'type' => 'file', 'label' => 'notes.pdf',
            'file_path' => 'lesson-resources/notes.pdf', 'sort_order' => 0,
        ]);
        $url = "/api/v1/lesson-resources/{$resource->id}/download";

        $this->actAs($this->student());
        $this->getJson($url)->assertForbidden();
        $this->actAs($this->student(enrolled: true));
        $this->get($url)->assertOk()->assertDownload('notes.pdf');
        $this->actAs(User::factory()->create(['role' => 'admin']));
        $this->get($url)->assertOk();
    }

    public function test_path_outside_the_storage_folders_is_never_served(): void
    {
        $this->lesson->update(['video_path' => '../../.env']);
        $this->actAs(User::factory()->create(['role' => 'admin']));

        $this->getJson("/api/v1/lessons/{$this->lesson->id}/video")->assertNotFound();
    }

    // ---------- One-time migration command ----------

    public function test_migration_command_moves_public_files_to_private_and_is_idempotent(): void
    {
        $public = Storage::disk('public_uploads');
        $private = Storage::disk('private_uploads');
        $public->put('payment-receipts/old.jpg', 'receipt');
        $public->put('course-videos/old.mp4', 'video');
        $public->put('lesson-resources/old.pdf', 'pdf');
        $public->put('lesson-thumbnails/thumb.png', 'thumb');   // public by design: must stay
        $public->put('testimonials/image/t.webp', 'testimonial'); // public by design: must stay

        $this->artisan('app:migrate-uploads-to-private', ['--dry-run' => true])->assertSuccessful();
        $public->assertExists('payment-receipts/old.jpg'); // dry run changes nothing

        $this->artisan('app:migrate-receipts-to-private')->assertSuccessful(); // the alias runs the same command

        foreach (['payment-receipts/old.jpg', 'course-videos/old.mp4', 'lesson-resources/old.pdf'] as $path) {
            $public->assertMissing($path);
            $private->assertExists($path);
        }
        $this->assertSame('receipt', $private->get('payment-receipts/old.jpg'));
        $public->assertExists('lesson-thumbnails/thumb.png');
        $public->assertExists('testimonials/image/t.webp');

        $this->artisan('app:migrate-uploads-to-private')->assertSuccessful(); // second run: nothing left to move
        $private->assertExists('payment-receipts/old.jpg');
    }
}
