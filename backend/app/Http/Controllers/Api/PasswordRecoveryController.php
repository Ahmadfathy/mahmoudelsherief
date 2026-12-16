<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\OtpSendLimitException;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\EmailOtpService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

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
        $user = User::query()->where('email', $email)->first();

        if ($user?->isAdmin()) {
            // Admin passwords can't be reset by email (high-value accounts; reset them out of band, e.g. via
            // artisan). Same generic response, so the endpoint doesn't reveal which emails belong to admins.
            Log::warning('Password reset requested for an admin account; no code issued.', [
                'user_id' => $user->id,
                'ip' => $request->ip(),
            ]);
        } elseif ($user) {
            try {
                $otp->issue($email, 'password_reset');
            } catch (OtpSendLimitException $e) {
                // Cooldown / daily cap: no new code, but the same generic answer. A 429 here would tell
                // anyone which emails are registered.
                Log::info('Password reset code not re-sent: '.$e->reason, ['user_id' => $user->id]);
            }
        }

        // Generic on purpose: never reveals whether the email exists, and never contains the code.
        return response()->json([
            'message' => 'لو البريد مسجل عندنا، تم إرسال كود استعادة كلمة المرور. راجع صندوق الوارد.',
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
        // Admins are refused here too, so a reset code issued before this rule existed can't be used.
        if (! $user || $user->isAdmin()) {
            return response()->json(['message' => 'كود التحقق غير صحيح.'], 422);
        }

        $otp->verify($email, 'password_reset', $data['otp']);
        $user->update(['password' => $data['password']]);
        // A correct reset code proves the student owns this inbox, so it also verifies the email:
        // otherwise a student who never finished registration would reset, then still be blocked at login.
        if (! $user->email_verified_at) {
            $user->forceFill(['email_verified_at' => now()])->save();
        }
        $user->tokens()->delete();

        return response()->json(['message' => 'تم تغيير كلمة السر بنجاح.']);
    }
}
