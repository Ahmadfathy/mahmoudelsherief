<?php

namespace Tests\Feature;

use App\Exceptions\OtpSendLimitException;
use App\Mail\OtpCodeMail;
use App\Models\EmailOtpCode;
use App\Models\User;
use App\Services\EmailOtpService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class OtpTest extends TestCase
{
    use RefreshDatabase;

    private const WRONG = 'كود التحقق غير صحيح.';
    private const LOCKED = 'تم تجاوز عدد المحاولات. اطلب كودًا جديدًا.';
    private const EXPIRED = 'الكود منتهي أو غير صالح. اطلب كودًا جديدًا.';
    private const COOLDOWN = 'لازم تنتظر 60 ثانية قبل إعادة إرسال الكود.';
    private const DAILY = 'تم تجاوز الحد اليومي للكود. حاول غداً أو تواصل مع الدعم.';
    private const GENERIC_FORGOT = 'لو البريد مسجل عندنا، تم إرسال كود استعادة كلمة المرور. راجع صندوق الوارد.';

    protected function setUp(): void
    {
        parent::setUp();
        config(['otp.email_enabled' => false, 'otp.max_attempts' => 5, 'otp.expires_minutes' => 10]);
    }

    private function register(string $email = 'student@example.com', string $phone = '01000000001')
    {
        return $this->postJson('/api/v1/auth/register', [
            'name' => 'OTP Student', 'email' => $email, 'phone' => $phone,
            'password' => 'password123', 'password_confirmation' => 'password123',
        ]);
    }

    private function verify(string $otp, string $email = 'student@example.com')
    {
        return $this->postJson('/api/v1/auth/verify-registration', ['email' => $email, 'otp' => $otp, 'device_name' => 'tests']);
    }

    private function resend(string $email = 'student@example.com')
    {
        return $this->postJson('/api/v1/auth/resend-registration-otp', ['email' => $email]);
    }

    private function row(string $email = 'student@example.com', string $purpose = 'registration'): ?EmailOtpCode
    {
        return EmailOtpCode::where('email', $email)->where('purpose', $purpose)->first();
    }

    public function test_code_locks_after_five_wrong_attempts(): void
    {
        $this->register()->assertCreated();

        foreach (range(1, 4) as $attempt) {
            $this->verify('11111')->assertUnprocessable()->assertJsonPath('errors.otp.0', self::WRONG);
            $this->assertSame($attempt, $this->row()->attempts);
        }

        $this->verify('11111')->assertUnprocessable()->assertJsonPath('errors.otp.0', self::LOCKED);
        // Even the correct code is dead now.
        $this->verify('00000')->assertUnprocessable()->assertJsonPath('errors.otp.0', self::EXPIRED);
        $this->assertNull(User::where('email', 'student@example.com')->value('email_verified_at'));
    }

    public function test_expired_code_is_rejected_and_its_row_is_cleaned_up(): void
    {
        $this->register()->assertCreated();
        $this->travel(11)->minutes();

        $this->verify('00000')->assertUnprocessable()->assertJsonPath('errors.otp.0', self::EXPIRED);
        $this->assertNull(User::where('email', 'student@example.com')->value('email_verified_at'));

        // The row outlives the code only to keep the daily send count; it goes once that day is over.
        $this->artisan('app:cleanup-expired-otp-codes')->assertSuccessful();
        $this->assertNotNull($this->row());
        $this->travelTo(now()->addDay()->startOfDay()->addMinute());
        $this->artisan('app:cleanup-expired-otp-codes')->expectsOutput('Deleted 1 expired OTP codes.')->assertSuccessful();
        $this->assertNull($this->row());
    }

    public function test_a_used_code_cannot_be_reused(): void
    {
        $user = User::factory()->create(['email' => 'reset@example.com']);
        $this->postJson('/api/v1/auth/forgot-password', ['email' => $user->email])->assertOk();
        $reset = fn () => $this->postJson('/api/v1/auth/reset-password', [
            'email' => $user->email, 'otp' => '00000', 'password' => 'new-password', 'password_confirmation' => 'new-password',
        ]);

        $reset()->assertOk();
        $reset()->assertUnprocessable()->assertJsonPath('errors.otp.0', self::EXPIRED);
    }

    public function test_resend_cooldown_is_60_seconds(): void
    {
        $this->register()->assertCreated();

        $this->resend()->assertStatus(429)
            ->assertJsonPath('message', self::COOLDOWN)
            ->assertJsonPath('code', 'otp_cooldown')
            ->assertHeader('Retry-After');
        $this->assertSame(1, $this->row()->sends_today);

        $this->travel(59)->seconds();
        $this->resend()->assertStatus(429);

        $this->travel(2)->seconds();
        $this->resend()->assertOk();
        $this->assertSame(2, $this->row()->sends_today);
    }

    public function test_daily_cap_is_10_sends_and_resets_the_next_day(): void
    {
        $this->register()->assertCreated();
        $this->row()->forceFill(['sends_today' => 9, 'last_sent_at' => now()->subMinutes(5)])->save();

        $this->resend()->assertOk(); // 10th send
        $this->assertSame(10, $this->row()->sends_today);

        $this->travel(61)->seconds();
        $this->resend()->assertStatus(429)
            ->assertJsonPath('message', self::DAILY)
            ->assertJsonPath('code', 'otp_daily_limit');

        $this->travelTo(now()->addDay()->startOfDay()->addMinute());
        $this->resend()->assertOk();
        $this->assertSame(1, $this->row()->sends_today);
    }

    public function test_attempts_persist_across_resends(): void
    {
        $this->register()->assertCreated();
        foreach (range(1, 3) as $i) {
            $this->verify('11111')->assertJsonPath('errors.otp.0', self::WRONG);
        }

        $this->travel(61)->seconds();
        $this->resend()->assertOk();
        $this->assertSame(3, $this->row()->attempts);

        $this->verify('11111')->assertJsonPath('errors.otp.0', self::WRONG);
        $this->verify('11111')->assertJsonPath('errors.otp.0', self::LOCKED); // 5th in total
    }

    public function test_admin_email_in_forgot_password_gets_generic_200_and_no_code(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'email' => 'admin@example.com']);

        $this->postJson('/api/v1/auth/forgot-password', ['email' => $admin->email])
            ->assertOk()->assertJsonPath('message', self::GENERIC_FORGOT);

        $this->assertNull($this->row($admin->email, 'password_reset'));
    }

    public function test_forgot_password_stays_generic_during_cooldown(): void
    {
        $user = User::factory()->create(['email' => 'reset@example.com']);

        $this->postJson('/api/v1/auth/forgot-password', ['email' => $user->email])->assertOk();
        // A 429 here would reveal that the email is registered.
        $this->postJson('/api/v1/auth/forgot-password', ['email' => $user->email])
            ->assertOk()->assertJsonPath('message', self::GENERIC_FORGOT);
        $this->postJson('/api/v1/auth/forgot-password', ['email' => 'nobody@example.com'])
            ->assertOk()->assertJsonPath('message', self::GENERIC_FORGOT);
        $this->assertSame(1, $this->row($user->email, 'password_reset')->sends_today);
    }

    public function test_fixed_code_is_rejected_outside_local_and_testing(): void
    {
        Mail::fake();
        $this->app['env'] = 'production'; // EMAIL_OTP_ENABLED is still false here
        $this->assertFalse(EmailOtpService::usesFixedCode());

        $user = User::factory()->create(['email' => 'prod@example.com']);
        $this->postJson('/api/v1/auth/forgot-password', ['email' => $user->email])->assertOk();

        $code = null;
        Mail::assertQueued(OtpCodeMail::class, function (OtpCodeMail $mail) use (&$code): bool {
            $code = $mail->code;

            return $mail->hasTo('prod@example.com');
        });
        $this->assertFalse(Hash::check('00000', $this->row($user->email, 'password_reset')->code_hash));

        $reset = fn (string $otp) => $this->postJson('/api/v1/auth/reset-password', [
            'email' => $user->email, 'otp' => $otp, 'password' => 'new-password', 'password_confirmation' => 'new-password',
        ]);
        $reset('00000')->assertUnprocessable();
        $reset($code)->assertOk();
    }

    public function test_code_email_is_queued_not_sent_inline(): void
    {
        config(['otp.email_enabled' => true]);
        Queue::fake();

        $this->register()->assertCreated();

        Queue::assertPushed(\Illuminate\Mail\SendQueuedMailable::class, function ($job): bool {
            return $job->mailable instanceof OtpCodeMail && $job->tries === 3 && $job->shouldBeEncrypted === true;
        });
    }

    public function test_queue_failure_gives_503_and_rolls_back_registration(): void
    {
        config(['otp.email_enabled' => true]);
        Mail::shouldReceive('to')->andThrow(new \RuntimeException('queue store down'));

        $this->register()->assertStatus(503)->assertJsonPath('code', 'otp_delivery_failed');

        $this->assertDatabaseMissing('users', ['email' => 'student@example.com']);
        $this->assertNull($this->row());
    }

    public function test_queue_failure_on_resend_does_not_count_the_send(): void
    {
        $this->register()->assertCreated();
        $this->travel(61)->seconds();
        $sentAt = $this->row()->last_sent_at;

        config(['otp.email_enabled' => true]);
        Mail::shouldReceive('to')->andThrow(new \RuntimeException('queue store down'));
        $this->resend()->assertStatus(503);

        $this->assertEquals($sentAt, $this->row()->last_sent_at);
        $this->assertSame(1, $this->row()->sends_today);
    }

    public function test_service_throws_the_limit_exception_with_retry_after(): void
    {
        $service = app(EmailOtpService::class);
        $service->issue('direct@example.com', 'registration');
        $this->travel(20)->seconds();

        try {
            $service->issue('direct@example.com', 'registration');
            $this->fail('Expected the cooldown to apply.');
        } catch (OtpSendLimitException $e) {
            $this->assertSame('otp_cooldown', $e->reason);
            $this->assertSame(40, $e->retryAfter);
        }
    }

    public function test_cleanup_unverified_accounts_only_removes_old_unpaid_unverified_students(): void
    {
        $old = User::factory()->unverified()->create(['email' => 'old@example.com', 'created_at' => now()->subDays(8)]);
        EmailOtpCode::create(['email' => 'old@example.com', 'purpose' => 'registration', 'code_hash' => 'x', 'expires_at' => now()->subDays(8)]);
        $recent = User::factory()->unverified()->create(['created_at' => now()->subDays(2)]);
        $verified = User::factory()->create(['created_at' => now()->subDays(30)]);
        $admin = User::factory()->unverified()->create(['role' => 'admin', 'created_at' => now()->subDays(30)]);
        $paying = User::factory()->unverified()->create(['created_at' => now()->subDays(30)]);
        $course = \App\Models\Course::create(['title' => 'C', 'slug' => 'c', 'price' => 100, 'is_published' => true]);
        $paying->subscriptions()->create(['course_id' => $course->id, 'status' => 'pending']);

        $this->artisan('app:cleanup-unverified-accounts')->assertSuccessful();

        $this->assertModelMissing($old);
        $this->assertNull($this->row('old@example.com'));
        foreach ([$recent, $verified, $admin, $paying] as $kept) {
            $this->assertModelExists($kept);
        }
    }
}
