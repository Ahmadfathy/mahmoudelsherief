<?php

namespace Tests\Feature;

use App\Models\Course;
use App\Models\DiscountCode;
use App\Models\Payment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DiscountCodeTest extends TestCase
{
    use RefreshDatabase;

    public function test_discount_is_calculated_on_server_and_client_amount_is_ignored(): void
    {
        $student = User::factory()->create();
        $course = Course::create(['title' => 'Paid', 'slug' => 'paid', 'price' => 1000, 'currency' => 'EGP', 'is_published' => true]);
        DiscountCode::create([
            'code' => 'SAVE20', 'type' => 'percentage', 'value' => 20,
            'per_user_limit' => 1, 'is_active' => true,
        ]);
        Sanctum::actingAs($student);

        $this->postJson('/api/v1/discount-codes/validate', ['code' => 'save20', 'course_id' => $course->id])
            ->assertOk()
            ->assertJsonPath('original_amount', 1000)
            ->assertJsonPath('discount_amount', 200)
            ->assertJsonPath('final_amount', 800);

        $this->postJson('/api/v1/payments', [
            'course_id' => $course->id,
            'method' => 'instapay',
            'amount' => 1,
            'coupon_code' => 'SAVE20',
        ])->assertCreated()->assertJsonPath('payment.amount', '800.00');

        $this->assertDatabaseHas('payments', [
            'user_id' => $student->id, 'course_id' => $course->id,
            'amount' => 800, 'original_amount' => 1000, 'discount_amount' => 200,
        ]);
    }

    public function test_coupon_is_applied_after_the_course_sale_price(): void
    {
        $student = User::factory()->create();
        $course = Course::create([
            'title' => 'Sale course', 'slug' => 'sale-course', 'price' => 1000,
            'discounted_price' => 800, 'currency' => 'EGP', 'is_published' => true,
        ]);
        DiscountCode::create([
            'code' => 'EXTRA25', 'type' => 'percentage', 'value' => 25,
            'per_user_limit' => 1, 'is_active' => true,
        ]);
        Sanctum::actingAs($student);

        $this->postJson('/api/v1/discount-codes/validate', ['code' => 'EXTRA25', 'course_id' => $course->id])
            ->assertOk()
            ->assertJsonPath('original_amount', 800)
            ->assertJsonPath('discount_amount', 200)
            ->assertJsonPath('final_amount', 600);
    }

    public function test_pending_payment_reserves_code_and_rejection_releases_it(): void
    {
        $student = User::factory()->create();
        $admin = User::factory()->create(['role' => 'admin']);
        $course = Course::create(['title' => 'Paid', 'slug' => 'paid', 'price' => 500, 'currency' => 'EGP', 'is_published' => true]);
        DiscountCode::create([
            'code' => 'ONCE', 'type' => 'fixed', 'value' => 100,
            'usage_limit' => 1, 'per_user_limit' => 1, 'is_active' => true,
        ]);
        Sanctum::actingAs($student);
        $paymentId = $this->postJson('/api/v1/payments', [
            'course_id' => $course->id, 'method' => 'vodafone_cash', 'coupon_code' => 'ONCE',
        ])->assertCreated()->json('payment.id');

        $this->postJson('/api/v1/discount-codes/validate', ['code' => 'ONCE', 'course_id' => $course->id])
            ->assertUnprocessable();

        Sanctum::actingAs($admin);
        $this->patchJson('/api/v1/admin/payments/'.$paymentId.'/reject', ['admin_notes' => 'Rejected'])->assertOk();

        Sanctum::actingAs($student);
        $this->postJson('/api/v1/discount-codes/validate', ['code' => 'ONCE', 'course_id' => $course->id])
            ->assertOk()->assertJsonPath('final_amount', 400);
    }

    public function test_expired_or_wrong_course_code_is_rejected(): void
    {
        $student = User::factory()->create();
        $course = Course::create(['title' => 'One', 'slug' => 'one', 'price' => 500, 'is_published' => true]);
        $other = Course::create(['title' => 'Two', 'slug' => 'two', 'price' => 500, 'is_published' => true]);
        DiscountCode::create([
            'code' => 'COURSE1', 'type' => 'fixed', 'value' => 50, 'course_id' => $course->id,
            'ends_at' => now()->subDay(), 'per_user_limit' => 1, 'is_active' => true,
        ]);
        Sanctum::actingAs($student);

        $this->postJson('/api/v1/discount-codes/validate', ['code' => 'COURSE1', 'course_id' => $other->id])
            ->assertUnprocessable();
        $this->postJson('/api/v1/discount-codes/validate', ['code' => 'COURSE1', 'course_id' => $course->id])
            ->assertUnprocessable();
    }
}
