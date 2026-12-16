<?php

namespace App\Services;

use App\Models\User;
use App\Support\AccountIdentity;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthService
{
    /**
     * Admin sessions end 12 hours after login, idle or not (no sliding renewal). Set per token, so the
     * global sanctum.expiration (null) and student sessions are untouched.
     */
    public const ADMIN_TOKEN_TTL_HOURS = 12;

    public function __construct(private readonly EmailOtpService $otp) {}

    public function register(array $data): array
    {
        return DB::transaction(function () use ($data): array {
            $email = AccountIdentity::normalizeEmail($data['email']);
            $user = User::create([
                'name' => $data['name'],
                'email' => $email,
                'phone' => AccountIdentity::normalizePhone($data['phone'] ?? null),
                'password' => $data['password'],
                'role' => 'student',
                'status' => 'active',
            ]);
            $this->otp->issue($email, 'registration');

            return ['user' => $user, 'email' => $email, 'requires_otp' => true];
        });
    }

    public function verifyRegistration(array $data): array
    {
        $email = strtolower(trim($data['email']));
        $user = User::query()->where('email', $email)->where('role', 'student')->first();
        if (! $user) {
            // Was firstOrFail(): a 404 with Laravel's English "No query results for model" text.
            throw ValidationException::withMessages(['email' => ['البريد الإلكتروني غير موجود. سجّل من جديد.']]);
        }
        $this->otp->verify($email, 'registration', $data['otp']);
        $user->forceFill(['email_verified_at' => now()])->save();
        $user->tokens()->delete();

        return [
            'user' => $user->fresh()->sessionPayload('student'),
            'token' => $user->createToken($data['device_name'] ?? 'web', ['role:student'])->plainTextToken,
        ];
    }

    public function login(array $data): array
    {
        $user = User::where('phone', $data['phone'])->first();

        if (! $user || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages(['phone' => ['رقم الموبايل أو كلمة السر غير صحيحة.']]);
        }

        abort_if($user->status !== 'active', 403, 'هذا الحساب موقوف. تواصل مع الإدارة.');

        $accountRole = $user->normalizedRole();
        $loginRole = $data['login_as'] ?? $accountRole;

        if (! $user->isAdmin() && ! $user->email_verified_at) {
            // Credentials are already proven correct at this point, so it's safe to return the email:
            // the frontend uses `code` + `email` to take the student straight to the OTP step.
            $message = 'البريد الإلكتروني غير مفعّل. أكمل إدخال كود التحقق.';
            throw new HttpResponseException(response()->json([
                'message' => $message,
                'code' => 'email_not_verified',
                'email' => $user->email,
                'errors' => ['email' => [$message]],
            ], 422));
        }

        if (($data['login_as'] ?? null) === 'student' && $user->isAdmin()) {
            throw ValidationException::withMessages([
                'phone' => ['هذا حساب أدمن. استخدم صفحة دخول الأدمن.'],
            ]);
        }

        if (($data['login_as'] ?? null) === 'admin' && ! $user->isAdmin()) {
            throw ValidationException::withMessages([
                'phone' => ['هذا الحساب ليس حساب أدمن.'],
            ]);
        }

        return DB::transaction(function () use ($user, $data, $loginRole): array {
            /** @var User $lockedUser */
            $lockedUser = User::query()->lockForUpdate()->findOrFail($user->getKey());

            // Students are allowed one active browser/device session only. Keeping
            // this scoped to students avoids interrupting the admin workflow.
            if (! $lockedUser->isAdmin()) {
                $lockedUser->tokens()->delete();
            }

            return [
                'user' => $lockedUser->sessionPayload($loginRole),
                'token' => $lockedUser->createToken(
                    $data['device_name'] ?? 'web',
                    ['role:'.$loginRole],
                    $lockedUser->isAdmin() ? now()->addHours(self::ADMIN_TOKEN_TTL_HOURS) : null,
                )->plainTextToken,
            ];
        });
    }

    public function logout(User $user): void
    {
        $user->currentAccessToken()?->delete();
    }
}
