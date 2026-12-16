<?php

namespace App\Services;

use App\Mail\OtpCodeMail;
use App\Models\EmailOtpCode;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;

class EmailOtpService
{
    /**
     * The fixed development code is only ever used locally / in tests with EMAIL_OTP_ENABLED=false.
     * Anywhere else a random code is generated and emailed, whatever the config says
     * (AppServiceProvider also refuses to boot a non-local app with OTP disabled).
     */
    public static function usesFixedCode(): bool
    {
        return ! config('otp.email_enabled') && app()->environment('local', 'testing');
    }

    public function issue(string $email, string $purpose): void
    {
        $email = strtolower(trim($email));
        $fixedCode = self::usesFixedCode();
        $code = $fixedCode ? '00000' : str_pad((string) random_int(0, 99999), 5, '0', STR_PAD_LEFT);
        $expiresMinutes = max(1, (int) config('otp.expires_minutes', 10));

        EmailOtpCode::query()->updateOrCreate(
            ['email' => $email, 'purpose' => $purpose],
            ['code_hash' => Hash::make($code), 'attempts' => 0, 'expires_at' => now()->addMinutes($expiresMinutes)]
        );

        if ($fixedCode) {
            // Never echoed in API responses; local developers read it from storage/logs/laravel.log.
            Log::info("[dev OTP] {$purpose} code for {$email}: {$code}");

            return;
        }

        Mail::to($email)->send(new OtpCodeMail($code, $purpose, $expiresMinutes));
    }

    public function verify(string $email, string $purpose, string $code): void
    {
        // The transaction only decides and writes; it never throws. Throwing inside it would roll back the
        // attempts increment / row deletion, which is what kept the max-attempts lock from ever triggering.
        $result = DB::transaction(function () use ($email, $purpose, $code): string {
            $otp = EmailOtpCode::query()
                ->where('email', strtolower(trim($email)))
                ->where('purpose', $purpose)
                ->lockForUpdate()
                ->first();

            if (! $otp || $otp->expires_at->isPast()) {
                $otp?->delete();

                return 'expired';
            }

            if (! Hash::check($code, $otp->code_hash)) {
                $otp->increment('attempts');
                if ($otp->attempts >= max(1, (int) config('otp.max_attempts', 5))) {
                    $otp->delete();

                    return 'locked';
                }

                return 'wrong';
            }

            // Correct: one-time use.
            $otp->delete();

            return 'ok';
        });

        $messages = [
            'expired' => 'الكود منتهي أو غير صالح. اطلب كودًا جديدًا.',
            'locked' => 'تم تجاوز عدد المحاولات. اطلب كودًا جديدًا.',
            'wrong' => 'كود التحقق غير صحيح.',
        ];

        if ($result !== 'ok') {
            throw ValidationException::withMessages(['otp' => [$messages[$result]]]);
        }
    }
}
