<?php

namespace App\Support;

use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * The single place that decides what "the same email / phone" means. Every path that creates or edits a
 * user (public register, admin create, profile edit, app:create-admin, seeder) normalizes through here
 * BEFORE validating, so the `unique` checks compare the exact value that will be stored.
 *
 * Gmail "+label" and dot variants are deliberately NOT treated as the same address (see the report).
 */
final class AccountIdentity
{
    /** Trim + lowercase. Stored form of every email. */
    public static function normalizeEmail(?string $email): string
    {
        return mb_strtolower(trim((string) $email));
    }

    public static function normalizePhone(?string $phone): string
    {
        return PhoneNumber::normalize($phone);
    }

    /** Replaces the request's email/phone (when sent) with their normalized form, ahead of validate(). */
    public static function prepare(Request $request): void
    {
        $normalized = [];
        if ($request->has('email')) {
            $normalized['email'] = self::normalizeEmail($request->input('email'));
        }
        if ($request->has('phone')) {
            $normalized['phone'] = self::normalizePhone($request->input('phone'));
        }
        $request->merge($normalized);
    }

    /** @return array<int, mixed> */
    public static function emailRules(?int $ignoreUserId = null): array
    {
        return ['required', 'string', 'email:strict', 'max:255', Rule::unique('users', 'email')->ignore($ignoreUserId)];
    }

    /** @return array<int, mixed> */
    public static function phoneRules(?int $ignoreUserId = null): array
    {
        return ['required', 'regex:/^01[0125][0-9]{8}$/', Rule::unique('users', 'phone')->ignore($ignoreUserId)];
    }

    /** @return array<string, string> */
    public static function messages(): array
    {
        return [
            'email.required' => 'من فضلك اكتب البريد الإلكتروني.',
            'email.email' => 'من فضلك اكتب بريدًا إلكترونيًا صحيحًا.',
            'email.unique' => 'البريد الإلكتروني مسجل بالفعل.',
            'phone.required' => 'من فضلك اكتب رقم الموبايل.',
            'phone.regex' => 'رقم الموبايل غير صحيح. اكتب 10 أرقام بعد كود مصر +20.',
            'phone.unique' => 'رقم الموبايل مسجل بالفعل.',
        ];
    }
}
