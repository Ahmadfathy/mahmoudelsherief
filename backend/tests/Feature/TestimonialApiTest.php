<?php

namespace Tests\Feature;

use App\Models\Testimonial;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TestimonialApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_upload_each_testimonial_type(): void
    {
        Storage::fake('public_uploads');
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));

        $files = [
            'image' => UploadedFile::fake()->image('message.jpg'),
            'video' => UploadedFile::fake()->create('review.mp4', 500, 'video/mp4'),
            'audio' => UploadedFile::fake()->create('review.mp3', 200, 'audio/mpeg'),
        ];

        foreach ($files as $type => $file) {
            $response = $this->post('/api/v1/admin/testimonials', [
                'type' => $type,
                'title' => 'رأي جديد',
                'customer_name' => 'طالب',
                'file' => $file,
                'is_published' => '1',
            ])->assertCreated();

            Storage::disk('public_uploads')->assertExists($response->json('testimonial.file_path'));
        }

        $this->assertDatabaseCount('testimonials', 3);
    }

    public function test_public_endpoint_only_returns_published_testimonials(): void
    {
        Testimonial::create(['type' => 'image', 'file_path' => 'testimonials/image/visible.jpg', 'is_published' => true]);
        Testimonial::create(['type' => 'audio', 'file_path' => 'testimonials/audio/hidden.mp3', 'is_published' => false]);

        $this->getJson('/api/v1/testimonials')
            ->assertOk()
            ->assertJsonCount(1, 'testimonials')
            ->assertJsonPath('testimonials.0.type', 'image');
    }

    public function test_student_cannot_manage_testimonials(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'student']));
        $this->getJson('/api/v1/admin/testimonials')->assertForbidden();
    }
}
