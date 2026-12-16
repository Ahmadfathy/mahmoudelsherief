<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\PhoneNumber;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Note: tests run on SQLite, whose `=` is case-sensitive (MySQL's utf8mb4_unicode_ci is not). Before the
 * fix the email-case test failed here with a 500 (unique index violation), which is exactly what a
 * case-sensitive production database would have done.
 */
class DuplicateAccountTest extends TestCase
{
    use RefreshDatabase;

    private const EMAIL_TAKEN = 'البريد الإلكتروني مسجل بالفعل.';
    private const PHONE_TAKEN = 'رقم الموبايل مسجل بالفعل.';

    protected function setUp(): void
    {
        parent::setUp();
        config(['otp.email_enabled' => false]);
    }

    private function register(string $email, string $phone)
    {
        return $this->postJson('/api/v1/auth/register', [
            'name' => 'Dup Test', 'email' => $email, 'phone' => $phone,
            'password' => 'password123', 'password_confirmation' => 'password123',
        ]);
    }

    public function test_email_case_variation_is_the_same_account(): void
    {
        $this->register('Ahmad@Example.com', '01000000001')->assertCreated();
        $this->assertDatabaseHas('users', ['email' => 'ahmad@example.com']);

        $this->register('ahmad@example.com', '01000000002')
            ->assertUnprocessable()->assertJsonPath('errors.email.0', self::EMAIL_TAKEN);
        $this->register('AHMAD@EXAMPLE.COM', '01000000003')
            ->assertUnprocessable()->assertJsonPath('errors.email.0', self::EMAIL_TAKEN);
        $this->assertSame(1, User::count());
    }

    public function test_email_whitespace_is_ignored(): void
    {
        $this->register('  ahmad@example.com ', '01000000001')->assertCreated();
        $this->assertDatabaseHas('users', ['email' => 'ahmad@example.com']);

        $this->register('ahmad@example.com', '01000000002')->assertJsonPath('errors.email.0', self::EMAIL_TAKEN);
    }

    public function test_phone_trailing_space_is_the_same_number(): void
    {
        $this->register('a@example.com', '01000000000')->assertCreated();

        $this->register('b@example.com', '01000000000 ')
            ->assertUnprocessable()->assertJsonPath('errors.phone.0', self::PHONE_TAKEN);
    }

    public function test_phone_country_code_forms_are_the_same_number(): void
    {
        $this->register('a@example.com', '01000000000')->assertCreated();

        foreach (['+201000000000', '201000000000', '00201000000000', '+20 100 000 0000', '010-0000-0000'] as $i => $variant) {
            $this->register("v{$i}@example.com", $variant)
                ->assertUnprocessable()->assertJsonPath('errors.phone.0', self::PHONE_TAKEN);
        }
        $this->assertSame(1, User::count());
    }

    public function test_arabic_digit_phone_is_stored_as_ascii_and_stays_unique(): void
    {
        $this->register('a@example.com', '٠١٠٠٠٠٠٠٠٠٠')->assertCreated();
        $this->assertDatabaseHas('users', ['email' => 'a@example.com', 'phone' => '01000000000']);

        $this->register('b@example.com', '01000000000')->assertJsonPath('errors.phone.0', self::PHONE_TAKEN);
        $this->register('c@example.com', '۰۱۰۰۰۰۰۰۰۰۰')->assertJsonPath('errors.phone.0', self::PHONE_TAKEN); // Persian digits
        $this->register('d@example.com', '+٢٠١٠٠٠٠٠٠٠٠٠')->assertJsonPath('errors.phone.0', self::PHONE_TAKEN);
    }

    public function test_arabic_digit_phone_can_log_in(): void
    {
        $this->register('a@example.com', '01000000000')->assertCreated();
        User::query()->update(['email_verified_at' => now()]);

        $this->postJson('/api/v1/auth/login', ['phone' => '٠١٠٠٠٠٠٠٠٠٠', 'password' => 'password123', 'login_as' => 'student'])
            ->assertOk();
    }

    public function test_admin_created_user_uses_the_same_rules(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $create = fn (string $email, string $phone) => $this->postJson('/api/v1/admin/users', [
            'name' => 'Added', 'email' => $email, 'phone' => $phone,
            'password' => 'password123', 'password_confirmation' => 'password123',
        ]);

        $create('Ahmad@Example.com', '01000000001')->assertCreated();
        $this->assertDatabaseHas('users', ['email' => 'ahmad@example.com']);

        $create('ahmad@example.com', '01000000002')
            ->assertUnprocessable()->assertJsonPath('errors.email.0', self::EMAIL_TAKEN);
        $create('other@example.com', '+20 100 000 0001')
            ->assertUnprocessable()->assertJsonPath('errors.phone.0', self::PHONE_TAKEN);
    }

    public function test_profile_edit_cannot_take_another_accounts_email_or_phone(): void
    {
        User::factory()->create(['email' => 'first@example.com', 'phone' => '01000000001']);
        $second = User::factory()->create(['email' => 'second@example.com', 'phone' => '01000000002']);
        Sanctum::actingAs($second);

        $this->patchJson('/api/v1/profile', ['name' => 'X', 'email' => ' First@Example.com', 'phone' => '01000000002'])
            ->assertUnprocessable()->assertJsonPath('errors.email.0', self::EMAIL_TAKEN);
        $this->patchJson('/api/v1/profile', ['name' => 'X', 'email' => 'second@example.com', 'phone' => '+201000000001'])
            ->assertUnprocessable()->assertJsonPath('errors.phone.0', self::PHONE_TAKEN);
        // Re-saving your own values in another format is fine and stores the normalized form.
        $this->patchJson('/api/v1/profile', ['name' => 'X', 'email' => 'SECOND@example.com', 'phone' => '٠١٠٠٠٠٠٠٠٠٢'])->assertOk();
        $this->assertDatabaseHas('users', ['id' => $second->id, 'email' => 'second@example.com', 'phone' => '01000000002']);
    }

    public function test_gmail_plus_and_dot_variants_are_separate_accounts_by_design(): void
    {
        // Documented trade-off: not blocked (see report). Flip this test if alias blocking is adopted.
        $this->register('ahmad+1@gmail.com', '01000000001')->assertCreated();
        $this->register('ahmad+2@gmail.com', '01000000002')->assertCreated();
        $this->register('a.hmad@gmail.com', '01000000003')->assertCreated();
    }

    public function test_create_admin_command_rejects_a_phone_owned_by_another_account(): void
    {
        User::factory()->create(['email' => 'student@example.com', 'phone' => '01000000001']);

        $this->artisan('app:create-admin', [
            '--name' => 'Admin', '--email' => ' New.Admin@Example.com ', '--phone' => '+201000000001', '--password' => 'password123',
        ])->assertFailed();
        $this->assertDatabaseMissing('users', ['email' => 'new.admin@example.com']);

        $this->artisan('app:create-admin', [
            '--name' => 'Admin', '--email' => ' New.Admin@Example.com ', '--phone' => '+201000000009', '--password' => 'password123',
        ])->assertSuccessful();
        $this->assertDatabaseHas('users', ['email' => 'new.admin@example.com', 'phone' => '01000000009', 'role' => 'admin']);
    }

    public function test_phone_normalizer_cases(): void
    {
        foreach ([
            '01000000000' => '01000000000',
            ' 01000000000 ' => '01000000000',
            '+201000000000' => '01000000000',
            '201000000000' => '01000000000',
            '00201000000000' => '01000000000',
            '1000000000' => '01000000000',
            '(010) 0000-0000' => '01000000000',
            '٠١٠٠٠٠٠٠٠٠٠' => '01000000000',
            '۰۱۰۰۰۰۰۰۰۰۰' => '01000000000',
        ] as $input => $expected) {
            $this->assertSame($expected, PhoneNumber::normalize($input), "input: '$input'");
        }
    }
}
