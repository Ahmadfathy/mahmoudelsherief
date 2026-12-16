<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthService
{
    public function __construct(private readonly EmailOtpService $otp) {}

    public function register(array $data): array
    {
        return DB::transaction(function () use ($data): array {
            $email = strtolower($data['email']);
            $user = User::create([
                'name' => $data['name'],
                'email' => $email,
                'phone' => $data['phone'] ?? null,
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
        $email = strtolower($data['email']);
        $user = User::query()->where('email', $email)->where('role', 'student')->firstOrFail();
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
            throw ValidationException::withMessages(['email' => ['البريد الإلكتروني غير مفعّل. أكمل إدخال كود التحقق.']]);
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
                )->plainTextToken,
            ];
        });
    }

    public function logout(User $user): void
    {
        $user->currentAccessToken()?->delete();
    }
}
