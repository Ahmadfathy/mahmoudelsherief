<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\PersonalAccessToken;
use Tests\TestCase;

class AdminSessionTest extends TestCase
{
    use RefreshDatabase;

    private function login(User $user, string $as): string
    {
        return $this->postJson('/api/v1/auth/login', [
            'phone' => $user->phone, 'password' => 'password', 'login_as' => $as, 'device_name' => 'tests',
        ])->assertOk()->json('token');
    }

    private function me(string $token)
    {
        // Fresh guard state per call, so each request authenticates its own token.
        $this->app['auth']->forgetGuards();

        return $this->withToken($token)->getJson('/api/v1/me');
    }

    public function test_admin_token_expires_12_hours_after_login(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $token = $this->login($admin, 'admin');

        $expiresAt = PersonalAccessToken::findToken($token)->expires_at;
        $this->assertNotNull($expiresAt);
        $this->assertEqualsWithDelta(now()->addHours(12)->timestamp, $expiresAt->timestamp, 5);

        $this->travel(11)->hours();
        $this->travel(59)->minutes();
        $this->me($token)->assertOk();

        $this->travel(2)->minutes(); // 12h01m after login
        $this->me($token)->assertUnauthorized();
    }

    public function test_using_the_admin_token_does_not_extend_it(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $token = $this->login($admin, 'admin');
        $original = PersonalAccessToken::findToken($token)->expires_at;

        $this->travel(6)->hours();
        $this->me($token)->assertOk();

        $this->assertTrue($original->equalTo(PersonalAccessToken::findToken($token)->expires_at));
    }

    public function test_student_tokens_still_have_no_expiry(): void
    {
        $student = User::factory()->create(['role' => 'student']);
        $token = $this->login($student, 'student');

        $this->assertNull(PersonalAccessToken::findToken($token)->expires_at);
        $this->travel(30)->days();
        $this->me($token)->assertOk();
    }
}
