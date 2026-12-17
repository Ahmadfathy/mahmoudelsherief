<?php

namespace Tests\Feature;

use App\Models\Course;
use App\Models\DiscountCode;
use App\Models\Payment;
use App\Models\Subscription;
use App\Models\Testimonial;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_student_cannot_access_admin_api(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'student']));
        $this->getJson('/api/v1/admin/dashboard')->assertForbidden();
    }

    public function test_admin_can_create_course_and_verify_payment(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $student = User::factory()->create();
        Sanctum::actingAs($admin);

        $courseId = $this->postJson('/api/v1/admin/courses', [
            'title' => 'Photography',
            'slug' => 'photography',
            'is_published' => true,
        ])->assertCreated()->json('course.id');

        $payment = Payment::create([
            'user_id' => $student->id,
            'course_id' => $courseId,
            'method' => 'instapay',
            'amount' => 1999,
            'status' => 'pending',
        ]);

        $this->patchJson('/api/v1/admin/payments/'.$payment->id.'/verify')->assertOk();
        $this->assertDatabaseHas('payments', ['id' => $payment->id, 'status' => 'verified']);
        $this->assertDatabaseHas('subscriptions', ['user_id' => $student->id, 'course_id' => $courseId, 'status' => 'approved']);
    }

    public function test_admin_can_upload_image_pdf_and_audio_lesson_resources(): void
    {
        Storage::fake('public_uploads');
        Storage::fake('private_uploads');
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $course = Course::create([
            'title' => 'Resources Course',
            'slug' => 'resources-course',
            'is_published' => true,
        ]);
        $unit = $course->units()->create(['title' => 'Unit 1', 'slug' => 'unit-1']);

        $response = $this->post('/api/v1/admin/units/'.$unit->id.'/lessons', [
            'title' => 'Lesson with files',
            'thumbnail' => UploadedFile::fake()->image('lesson-cover.webp', 1280, 720),
            'resource_files' => [
                UploadedFile::fake()->image('guide.jpg'),
                UploadedFile::fake()->create('notes.pdf', 100, 'application/pdf'),
                UploadedFile::fake()->create('audio.mp3', 200, 'audio/mpeg'),
            ],
        ]);

        $response->assertCreated()->assertJsonCount(3, 'lesson.resources');
        $response->assertJsonPath('lesson.thumbnail_image_url', fn ($url) => is_string($url) && str_contains($url, 'lesson-thumbnails/'));
        $this->assertDatabaseCount('lesson_resources', 3);
        Storage::disk('public_uploads')->assertExists($response->json('lesson.thumbnail_image'));
        foreach ($response->json('lesson.resources') as $resource) {
            Storage::disk('private_uploads')->assertExists($resource['file_path']);
            Storage::disk('public_uploads')->assertMissing($resource['file_path']);
        }
    }

    public function test_admin_can_paste_a_bunny_stream_embed_code(): void
    {
        config(['services.bunny_stream.library_id' => '832627']);
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $course = Course::create(['title' => 'Bunny course', 'slug' => 'bunny-course']);
        $unit = $course->units()->create(['title' => 'Unit']);
        $embed = '<div><iframe src="https://player.mediadelivery.net/embed/832627/da801cf6-b3c0-444b-b6d5-ee05b23c3936?autoplay=true&muted=true&loop=false"></iframe></div>';

        $response = $this->postJson('/api/v1/admin/units/'.$unit->id.'/lessons', [
            'title' => 'Bunny lesson',
            'video_type' => 'bunny',
            'video_url' => $embed,
        ])->assertCreated()
            ->assertJsonPath('lesson.video_type', 'bunny');

        $url = $response->json('lesson.video_url');
        $this->assertStringStartsWith('https://player.mediadelivery.net/embed/832627/da801cf6-b3c0-444b-b6d5-ee05b23c3936?', $url);
        $this->assertStringContainsString('autoplay=false', $url);
        $this->assertStringContainsString('muted=false', $url);
        $this->assertStringNotContainsString('<iframe', $url);
    }

    public function test_admin_can_reorder_lessons_inside_a_unit(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $course = Course::create(['title' => 'Ordered course', 'slug' => 'ordered-course']);
        $unit = $course->units()->create(['title' => 'Unit']);
        $first = $unit->lessons()->create(['title' => 'First', 'slug' => 'first', 'sort_order' => 0]);
        $second = $unit->lessons()->create(['title' => 'Second', 'slug' => 'second', 'sort_order' => 1]);
        $third = $unit->lessons()->create(['title' => 'Third', 'slug' => 'third', 'sort_order' => 2]);

        $this->putJson('/api/v1/admin/units/'.$unit->id.'/lessons/reorder', [
            'lesson_ids' => [$third->id, $first->id, $second->id],
        ])->assertOk()
            ->assertJsonPath('lessons.0.id', $third->id)
            ->assertJsonPath('lessons.1.id', $first->id)
            ->assertJsonPath('lessons.2.id', $second->id);

        $this->assertDatabaseHas('lessons', ['id' => $third->id, 'sort_order' => 0]);
        $this->assertDatabaseHas('lessons', ['id' => $first->id, 'sort_order' => 1]);
        $this->assertDatabaseHas('lessons', ['id' => $second->id, 'sort_order' => 2]);
    }

    public function test_zero_price_course_is_automatically_free(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        Sanctum::actingAs($admin);
        $courseId = $this->postJson('/api/v1/admin/courses', [
            'title' => 'Free Course',
            'slug' => 'free-course',
            'price' => 0,
            'requires_subscription' => true,
            'is_published' => true,
        ])->assertCreated()->assertJsonPath('course.requires_subscription', false)->json('course.id');

        $this->assertDatabaseHas('courses', [
            'id' => $courseId,
            'price' => 0,
            'requires_subscription' => false,
        ]);

        Sanctum::actingAs(User::factory()->create());
        $this->getJson('/api/v1/my-courses/free-course')->assertOk();
        $this->postJson('/api/v1/payments', [
            'course_id' => $courseId,
            'method' => 'instapay',
        ])->assertUnprocessable();
    }

    public function test_admin_can_save_a_discounted_course_as_draft_then_publish_it(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));

        $response = $this->postJson('/api/v1/admin/courses', [
            'title' => 'Discounted draft',
            'slug' => 'discounted-draft',
            'price' => 1999,
            'discounted_price' => 1499,
            'requires_subscription' => true,
            'is_published' => false,
        ])->assertCreated()
            ->assertJsonPath('course.is_published', false)
            ->assertJsonPath('course.effective_price', 1499);

        $courseId = $response->json('course.id');
        $this->patchJson('/api/v1/admin/courses/'.$courseId, ['is_published' => true])
            ->assertOk()
            ->assertJsonPath('course.is_published', true);

        $this->postJson('/api/v1/admin/courses', [
            'title' => 'Invalid discount',
            'price' => 1000,
            'discounted_price' => 1000,
        ])->assertUnprocessable()->assertJsonValidationErrors('discounted_price');
    }

    public function test_admin_can_create_a_verified_student_and_optionally_activate_a_course(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $course = Course::create(['title' => 'Admin Assigned', 'slug' => 'admin-assigned', 'is_published' => true]);
        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/v1/admin/users', [
            'name' => 'Added Student',
            'email' => 'added@example.com',
            'phone' => '+20 101 555 5555',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'status' => 'active',
            'course_id' => $course->id,
        ])->assertCreated()
            ->assertJsonPath('user.role', 'student')
            ->assertJsonPath('user.status', 'active')
            ->assertJsonPath('subscription.status', 'approved');

        $userId = $response->json('user.id');
        $this->assertDatabaseHas('users', [
            'id' => $userId,
            'email' => 'added@example.com',
            'phone' => '01015555555',
        ]);
        $this->assertNotNull(User::findOrFail($userId)->email_verified_at);
        $this->assertDatabaseHas('subscriptions', [
            'user_id' => $userId,
            'course_id' => $course->id,
            'status' => 'approved',
            'approved_by' => $admin->id,
        ]);
    }

    public function test_admin_can_delete_a_student_and_their_related_records(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $student = User::factory()->create(['role' => 'student']);
        $course = Course::create(['title' => 'Deleted student course', 'slug' => 'deleted-student-course']);
        $subscription = Subscription::create([
            'user_id' => $student->id,
            'course_id' => $course->id,
            'status' => 'pending',
        ]);
        $payment = Payment::create([
            'user_id' => $student->id,
            'course_id' => $course->id,
            'subscription_id' => $subscription->id,
            'method' => 'instapay',
            'amount' => 100,
            'status' => 'pending',
        ]);
        $tokenId = $student->createToken('student-session')->accessToken->id;
        Sanctum::actingAs($admin);

        $this->deleteJson('/api/v1/admin/users/'.$student->id)
            ->assertOk()
            ->assertJsonPath('message', 'تم حذف المشترك نهائيًا.');

        $this->assertDatabaseMissing('users', ['id' => $student->id]);
        $this->assertDatabaseMissing('subscriptions', ['id' => $subscription->id]);
        $this->assertDatabaseMissing('payments', ['id' => $payment->id]);
        $this->assertDatabaseMissing('personal_access_tokens', ['id' => $tokenId]);

        $this->deleteJson('/api/v1/admin/users/'.$admin->id)->assertUnprocessable();
    }

    public function test_admin_dashboard_returns_live_platform_statistics(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $verifiedStudent = User::factory()->create(['role' => 'student', 'email_verified_at' => now(), 'created_at' => now()]);
        User::factory()->create(['role' => 'student', 'email_verified_at' => null, 'created_at' => now()->subMonths(2)]);
        $course = Course::create(['title' => 'Dashboard Course', 'slug' => 'dashboard-course', 'is_published' => true]);
        $unit = $course->units()->create(['title' => 'Unit']);
        $unit->lessons()->create(['title' => 'Lesson', 'slug' => 'dashboard-lesson', 'duration_seconds' => 3600]);
        Subscription::create(['user_id' => $verifiedStudent->id, 'course_id' => $course->id, 'status' => 'approved', 'starts_at' => now()->subDay(), 'approved_at' => now()]);
        $discount = DiscountCode::create(['code' => 'DASH20', 'type' => 'fixed', 'value' => 20, 'is_active' => true, 'created_by' => $admin->id]);
        DiscountCode::create(['code' => 'SCHEDULED', 'type' => 'fixed', 'value' => 10, 'is_active' => true, 'starts_at' => now()->addDay(), 'created_by' => $admin->id]);
        DiscountCode::create(['code' => 'DISABLED', 'type' => 'fixed', 'value' => 10, 'is_active' => false, 'created_by' => $admin->id]);
        Payment::create(['user_id' => $verifiedStudent->id, 'course_id' => $course->id, 'discount_code_id' => $discount->id, 'method' => 'instapay', 'amount' => 80, 'original_amount' => 100, 'discount_amount' => 20, 'status' => 'verified', 'verified_at' => now()]);
        Payment::create(['user_id' => $verifiedStudent->id, 'course_id' => $course->id, 'method' => 'instapay', 'amount' => 100, 'status' => 'pending']);
        Testimonial::create(['type' => 'image', 'file_path' => 'testimonials/one.jpg', 'is_published' => true]);
        Testimonial::create(['type' => 'image', 'file_path' => 'testimonials/two.jpg', 'is_published' => false]);
        Sanctum::actingAs($admin);

        $this->getJson('/api/v1/admin/dashboard')->assertOk()
            ->assertJsonPath('data.students.total', 2)
            ->assertJsonPath('data.students.active', 1)
            ->assertJsonPath('data.students.pendingVerification', 1)
            ->assertJsonPath('data.students.newThisMonth', 1)
            ->assertJsonPath('data.courses.total', 1)
            ->assertJsonPath('data.courses.totalLessons', 1)
            ->assertJsonPath('data.courses.totalHours', 1)
            ->assertJsonPath('data.payments.pending', 1)
            ->assertJsonPath('data.payments.totalRevenue', 80)
            ->assertJsonPath('data.discountCodes.active', 2)
            ->assertJsonPath('data.discountCodes.usedThisMonth', 1)
            ->assertJsonPath('data.discountCodes.totalSavings', 20)
            ->assertJsonPath('data.testimonials.total', 2)
            ->assertJsonPath('data.testimonials.published', 1)
            ->assertJsonPath('data.testimonials.pendingModeration', 1);
    }
}
