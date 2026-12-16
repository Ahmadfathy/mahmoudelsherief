<?php

namespace Tests\Feature;

use App\Models\Course;
use App\Models\CourseUnit;
use App\Models\Lesson;
use App\Models\Subscription;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CourseAccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_course_response_does_not_expose_locked_video(): void
    {
        [$course] = $this->courseWithLesson();

        $this->getJson('/api/v1/courses/'.$course->slug)
            ->assertOk()
            ->assertJsonMissing(['video_url' => 'https://example.com/secret.mp4']);
    }

    public function test_public_course_exposes_only_lessons_marked_as_free_preview(): void
    {
        [$course, $lockedLesson] = $this->courseWithLesson();
        $previewLesson = Lesson::create([
            'course_unit_id' => $lockedLesson->course_unit_id,
            'title' => 'Free preview',
            'slug' => 'free-preview',
            'video_type' => 'youtube',
            'video_url' => 'https://www.youtube.com/watch?v=preview123',
            'is_preview' => true,
            'is_published' => true,
        ]);

        $response = $this->getJson('/api/v1/courses/'.$course->slug)->assertOk();
        $lessons = collect($response->json('course.units.0.lessons'));

        $this->assertSame('https://www.youtube.com/watch?v=preview123', $lessons->firstWhere('id', $previewLesson->id)['video_url']);
        $this->assertArrayNotHasKey('video_url', $lessons->firstWhere('id', $lockedLesson->id));
    }

    public function test_bunny_preview_embed_is_signed_on_the_server(): void
    {
        config([
            'services.bunny_stream.library_id' => '832627',
            'services.bunny_stream.token_key' => 'test-token-key',
            'services.bunny_stream.token_ttl' => 3600,
        ]);
        [$course, $lesson] = $this->courseWithLesson();
        $videoId = 'da801cf6-b3c0-444b-b6d5-ee05b23c3936';
        $lesson->update([
            'video_type' => 'bunny',
            'video_url' => 'https://player.mediadelivery.net/embed/832627/'.$videoId.'?autoplay=false&muted=false',
            'is_preview' => true,
        ]);

        $url = $this->getJson('/api/v1/courses/'.$course->slug)
            ->assertOk()
            ->json('course.units.0.lessons.0.video_url');
        parse_str((string) parse_url($url, PHP_URL_QUERY), $query);

        $this->assertArrayHasKey('token', $query);
        $this->assertArrayHasKey('expires', $query);
        $this->assertSame(hash('sha256', 'test-token-key'.$videoId.$query['expires']), $query['token']);
    }

    public function test_uploaded_preview_video_is_public_but_regular_video_is_not(): void
    {
        Storage::fake('public_uploads');
        [$course, $lockedLesson] = $this->courseWithLesson();
        $lockedLesson->update(['video_type' => 'upload', 'video_path' => 'course-videos/locked.mp4']);
        $previewLesson = Lesson::create([
            'course_unit_id' => $lockedLesson->course_unit_id,
            'title' => 'Uploaded preview',
            'slug' => 'uploaded-preview',
            'video_type' => 'upload',
            'video_path' => 'course-videos/preview.mp4',
            'is_preview' => true,
            'is_published' => true,
        ]);
        Storage::disk('public_uploads')->put('course-videos/locked.mp4', 'locked');
        Storage::disk('public_uploads')->put('course-videos/preview.mp4', 'preview');

        $this->get('/api/v1/lessons/'.$previewLesson->id.'/preview-video')->assertOk();
        $this->get('/api/v1/lessons/'.$lockedLesson->id.'/preview-video')->assertForbidden();
    }

    public function test_public_media_urls_use_the_api_request_host(): void
    {
        Storage::fake('public_uploads');
        Storage::disk('public_uploads')->put('course-covers/cover.jpg', 'image');
        Course::create([
            'title' => 'Hosted Course',
            'slug' => 'hosted-course',
            'cover_image' => 'course-covers/cover.jpg',
            'is_published' => true,
        ]);

        $this->getJson('https://studio-back.cleverbusiness.net/api/v1/courses')
            ->assertOk()
            ->assertJsonPath(
                'data.0.cover_image_url',
                'https://studio-back.cleverbusiness.net/uploads/course-covers/cover.jpg'
            );
    }

    public function test_only_approved_student_can_open_paid_course_and_save_progress(): void
    {
        [$course, $lesson] = $this->courseWithLesson();
        $student = User::factory()->create();
        Sanctum::actingAs($student);

        $this->getJson('/api/v1/my-courses/'.$course->slug)->assertForbidden();

        Subscription::create([
            'user_id' => $student->id,
            'course_id' => $course->id,
            'status' => 'approved',
            'starts_at' => now(),
            'approved_at' => now(),
        ]);

        $this->getJson('/api/v1/my-courses/'.$course->slug)->assertOk();
        $this->putJson('/api/v1/lessons/'.$lesson->id.'/progress', [
            'last_position_seconds' => 90,
            'completed' => true,
        ])->assertOk();

        $this->assertDatabaseHas('lesson_progress', ['user_id' => $student->id, 'lesson_id' => $lesson->id, 'last_position_seconds' => 90]);
    }

    private function courseWithLesson(): array
    {
        $course = Course::create(['title' => 'Course', 'slug' => 'course', 'is_published' => true, 'requires_subscription' => true]);
        $unit = CourseUnit::create(['course_id' => $course->id, 'title' => 'Unit']);
        $lesson = Lesson::create([
            'course_unit_id' => $unit->id,
            'title' => 'Lesson',
            'slug' => 'lesson',
            'video_type' => 'url',
            'video_url' => 'https://example.com/secret.mp4',
        ]);

        return [$course, $lesson];
    }
}
