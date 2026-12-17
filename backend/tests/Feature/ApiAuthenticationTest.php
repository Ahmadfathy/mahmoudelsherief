<?php

namespace Tests\Feature;

use App\Mail\OtpCodeMail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ApiAuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_student_registers_then_verifies_the_default_otp_before_receiving_a_token(): void
    {
        config(['otp.email_enabled' => false]);
        $response = $this->postJson('/api/v1/auth/register', [
            'name' => 'Student One',
            'email' => 'student@example.com',
            'phone' => '01000000000',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'device_name' => 'tests',
        ]);

        $response->assertCreated()
            ->assertJsonPath('requires_otp', true)
            ->assertJsonMissingPath('token');
        $this->assertDatabaseHas('users', ['email' => 'student@example.com', 'role' => 'student']);
        $this->assertDatabaseCount('personal_access_tokens', 0);

        $this->postJson('/api/v1/auth/login', [
            'phone' => '01000000000',
            'password' => 'password123',
        ])->assertUnprocessable();

        $this->postJson('/api/v1/auth/verify-registration', [
            'email' => 'student@example.com',
            'otp' => '00000',
            'device_name' => 'tests',
        ])->assertOk()->assertJsonStructure(['user' => ['id', 'name', 'email'], 'token']);

        $this->assertNotNull(User::where('email', 'student@example.com')->value('email_verified_at'));
        $this->assertDatabaseCount('personal_access_tokens', 1);
    }

    public function test_real_otp_is_emailed_when_enabled(): void
    {
        Mail::fake();
        config(['otp.email_enabled' => true]);

        $this->postJson('/api/v1/auth/register', [
            'name' => 'Email Student',
            'email' => 'otp@example.com',
            'phone' => '01100000000',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertCreated();

        // Queued, not sent inline (OtpCodeMail is ShouldQueue).
        Mail::assertQueued(OtpCodeMail::class, function (OtpCodeMail $mail): bool {
            $this->assertMatchesRegularExpression('/^\d{5}$/', $mail->code);

            return $mail->hasTo('otp@example.com') && $mail->purpose === 'registration';
        });
    }

    public function test_password_can_be_reset_with_email_otp(): void
    {
        config(['otp.email_enabled' => false]);
        $user = User::factory()->create(['email' => 'reset@example.com', 'password' => 'old-password']);
        $user->createToken('old-session');

        $this->postJson('/api/v1/auth/forgot-password', ['email' => $user->email])
            ->assertOk();

        $this->postJson('/api/v1/auth/reset-password', [
            'email' => $user->email,
            'otp' => '11111',
            'password' => 'new-password',
            'password_confirmation' => 'new-password',
        ])->assertUnprocessable();

        $this->postJson('/api/v1/auth/reset-password', [
            'email' => $user->email,
            'otp' => '00000',
            'password' => 'new-password',
            'password_confirmation' => 'new-password',
        ])->assertOk();

        $this->assertTrue(Hash::check('new-password', $user->fresh()->password));
        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_active_user_can_login_and_suspended_user_cannot(): void
    {
        $user = User::factory()->create(['email' => 'login@example.com', 'status' => 'active']);

        $this->postJson('/api/v1/auth/login', ['phone' => $user->phone, 'password' => 'password'])
            ->assertOk()->assertJsonStructure(['user', 'token']);

        $user->update(['status' => 'suspended']);
        $this->postJson('/api/v1/auth/login', ['phone' => $user->phone, 'password' => 'password'])
            ->assertForbidden();
    }

    public function test_phone_is_normalized_for_login(): void
    {
        $user = User::factory()->create(['phone' => '01012205238']);

        $this->postJson('/api/v1/auth/login', [
            'phone' => '+20 101 220 5238',
            'password' => 'password',
        ])->assertOk();
    }

    public function test_a_second_student_login_revokes_the_previous_session(): void
    {
        $student = User::factory()->create(['role' => 'student', 'status' => 'active']);

        $firstToken = $this->postJson('/api/v1/auth/login', [
            'phone' => $student->phone,
            'password' => 'password',
            'device_name' => 'first-browser',
        ])->assertOk()->json('token');

        $secondToken = $this->postJson('/api/v1/auth/login', [
            'phone' => $student->phone,
            'password' => 'password',
            'device_name' => 'second-browser',
        ])->assertOk()->json('token');

        $this->withToken($firstToken)->getJson('/api/v1/me')->assertUnauthorized();
        $this->withToken($secondToken)->getJson('/api/v1/me')->assertOk();
        $this->assertDatabaseCount('personal_access_tokens', 1);
    }

    public function test_admin_logins_are_not_limited_to_one_session(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'status' => 'active']);

        $firstToken = $this->postJson('/api/v1/auth/login', [
            'phone' => $admin->phone,
            'password' => 'password',
            'device_name' => 'admin-first-browser',
        ])->assertOk()->json('token');

        $secondToken = $this->postJson('/api/v1/auth/login', [
            'phone' => $admin->phone,
            'password' => 'password',
            'device_name' => 'admin-second-browser',
        ])->assertOk()->json('token');

        $this->withToken($firstToken)->getJson('/api/v1/me')->assertOk();
        $this->withToken($secondToken)->getJson('/api/v1/me')->assertOk();
        $this->assertDatabaseCount('personal_access_tokens', 2);
    }

    public function test_admin_login_and_me_return_the_exact_same_normalized_user(): void
    {
        $admin = User::factory()->create(['role' => 'Admin', 'status' => 'active']);

        $login = $this->postJson('/api/v1/auth/login', [
            'phone' => $admin->phone,
            'password' => 'password',
            'device_name' => 'academy-admin',
            'login_as' => 'admin',
        ])->assertOk()
            ->assertJsonPath('user.role', 'admin');

        $me = $this->withToken($login->json('token'))
            ->getJson('/api/v1/me')
            ->assertOk()
            ->assertJsonPath('user.role', 'admin');

        $this->assertSame($login->json('user'), $me->json('user'));
        $this->assertDatabaseHas('personal_access_tokens', [
            'tokenable_id' => $admin->id,
            'name' => 'academy-admin',
            'abilities' => '["role:admin"]',
        ]);
    }

    public function test_me_uses_the_role_scoped_to_the_sanctum_token(): void
    {
        $user = User::factory()->create(['role' => 'student', 'status' => 'active']);
        $adminToken = $user->createToken('role-test', ['role:admin'])->plainTextToken;

        $this->withToken($adminToken)
            ->getJson('/api/v1/me')
            ->assertOk()
            ->assertJsonPath('user.role', 'admin');
    }

    public function test_admin_cannot_login_through_the_student_portal(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'status' => 'active']);

        $this->postJson('/api/v1/auth/login', [
            'phone' => $admin->phone,
            'password' => 'password',
            'login_as' => 'student',
        ])->assertUnprocessable()
            ->assertJsonPath('errors.phone.0', 'هذا حساب أدمن. استخدم صفحة دخول الأدمن.');

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_student_cannot_login_through_the_admin_portal(): void
    {
        $student = User::factory()->create(['role' => 'student', 'status' => 'active']);

        $this->postJson('/api/v1/auth/login', [
            'phone' => $student->phone,
            'password' => 'password',
            'login_as' => 'admin',
        ])->assertUnprocessable()
            ->assertJsonPath('errors.phone.0', 'هذا الحساب ليس حساب أدمن.');

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_api_preflight_allows_the_configured_frontends(): void
    {
        // Origins come only from CORS_ALLOWED_ORIGINS (see CorsTest); here, a local and a production frontend.
        config(['cors.allowed_origins' => ['http://localhost:5173', 'https://mahmoudelsherief.com']]);

        foreach (['http://localhost:5173', 'https://mahmoudelsherief.com'] as $origin) {
            foreach ([['/api/v1/auth/login', 'POST'], ['/api/v1/courses', 'GET']] as [$path, $method]) {
                $this->call('OPTIONS', $path, server: [
                    'HTTP_ORIGIN' => $origin,
                    'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => $method,
                    'HTTP_ACCESS_CONTROL_REQUEST_HEADERS' => 'content-type',
                ])->assertNoContent()
                    ->assertHeader('Access-Control-Allow-Origin', $origin)
                    ->assertHeader('Access-Control-Allow-Methods', $method);
            }
        }
    }

    public function test_student_and_admin_can_update_their_own_profile_without_changing_permissions(): void
    {
        foreach (['student', 'admin'] as $role) {
            $user = User::factory()->create(['role' => $role, 'status' => 'active']);
            Sanctum::actingAs($user);

            $this->patchJson('/api/v1/profile', [
                'name' => "Updated {$role}",
                'email' => "updated-{$role}@example.com",
                'phone' => $role === 'student' ? '+20 101 111 1111' : '01122222222',
                'role' => $role === 'student' ? 'admin' : 'student',
                'status' => 'suspended',
            ])->assertOk()
                ->assertJsonPath('user.name', "Updated {$role}")
                ->assertJsonPath('user.role', $role)
                ->assertJsonPath('user.status', 'active');

            $this->assertDatabaseHas('users', [
                'id' => $user->id,
                'phone' => $role === 'student' ? '01011111111' : '01122222222',
                'role' => $role,
                'status' => 'active',
            ]);
        }
    }

    public function test_user_can_change_password_only_with_the_correct_current_password(): void
    {
        $user = User::factory()->create(['password' => 'old-password']);
        Sanctum::actingAs($user);

        $this->putJson('/api/v1/profile/password', [
            'current_password' => 'wrong-password',
            'password' => 'new-password',
            'password_confirmation' => 'new-password',
        ])->assertUnprocessable()
            ->assertJsonPath('errors.current_password.0', 'كلمة السر الحالية غير صحيحة.');

        $this->putJson('/api/v1/profile/password', [
            'current_password' => 'old-password',
            'password' => 'new-password',
            'password_confirmation' => 'new-password',
        ])->assertOk();

        $this->assertTrue(Hash::check('new-password', $user->fresh()->password));
    }
}
