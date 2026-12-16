<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\EmailOtpService;
use Illuminate\Http\Request;

class PasswordRecoveryController extends Controller
{
    public function requestOtp(Request $request, EmailOtpService $otp)
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:255'],
        ], [
            'email.required' => 'من فضلك اكتب البريد الإلكتروني.',
            'email.email' => 'من فضلك اكتب بريدًا إلكترونيًا صحيحًا.',
        ]);

        $email = strtolower(trim($data['email']));
        if (User::query()->where('email', $email)->exists()) {
            $otp->issue($email, 'password_reset');
        }

        return response()->json([
            'message' => config('otp.email_enabled')
                ? 'لو البريد مسجل عندنا، تم إرسال كود استعادة كلمة المرور.'
                : 'استخدم كود الاستعادة التجريبي 00000.',
        ]);
    }

    public function reset(Request $request, EmailOtpService $otp)
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'otp' => ['required', 'digits:5'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ], [
            'email.required' => 'من فضلك اكتب البريد الإلكتروني.',
            'email.email' => 'من فضلك اكتب بريدًا إلكترونيًا صحيحًا.',
            'otp.required' => 'من فضلك اكتب كود التحقق.',
            'otp.digits' => 'كود التحقق يجب أن يكون 5 أرقام.',
            'password.required' => 'من فضلك اكتب كلمة السر الجديدة.',
            'password.min' => 'كلمة السر الجديدة يجب ألا تقل عن 8 حروف أو أرقام.',
            'password.confirmed' => 'تأكيد كلمة السر الجديدة غير مطابق.',
        ]);

        $email = strtolower(trim($data['email']));
        $user = User::query()->where('email', $email)->first();
        if (! $user) {
            return response()->json(['message' => 'كود التحقق غير صحيح.'], 422);
        }

        $otp->verify($email, 'password_reset', $data['otp']);
        $user->update(['password' => $data['password']]);
        $user->tokens()->delete();

        return response()->json(['message' => 'تم تغيير كلمة السر بنجاح.']);
    }
}
