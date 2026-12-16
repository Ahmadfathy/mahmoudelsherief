<?php

namespace App\Services;

use App\Mail\OtpCodeMail;
use App\Models\EmailOtpCode;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;

class EmailOtpService
{
    public function issue(string $email, string $purpose): void
    {
        $email = strtolower(trim($email));
        $code = config('otp.email_enabled') ? str_pad((string) random_int(0, 99999), 5, '0', STR_PAD_LEFT) : '00000';
        $expiresMinutes = max(1, (int) config('otp.expires_minutes', 10));

        EmailOtpCode::query()->updateOrCreate(
            ['email' => $email, 'purpose' => $purpose],
            ['code_hash' => Hash::make($code), 'attempts' => 0, 'expires_at' => now()->addMinutes($expiresMinutes)]
        );

        if (config('otp.email_enabled')) {
            Mail::to($email)->send(new OtpCodeMail($code, $purpose, $expiresMinutes));
        }
    }

    public function verify(string $email, string $purpose, string $code): void
    {
        DB::transaction(function () use ($email, $purpose, $code): void {
            $otp = EmailOtpCode::query()
                ->where('email', strtolower(trim($email)))
                ->where('purpose', $purpose)
                ->lockForUpdate()
                ->first();

            if (! $otp || $otp->expires_at->isPast()) {
                $otp?->delete();
                throw ValidationException::withMessages(['otp' => ['الكود منتهي أو غير صالح. اطلب كودًا جديدًا.']]);
            }

            if (! Hash::check($code, $otp->code_hash)) {
                $otp->increment('attempts');
                if ($otp->attempts >= max(1, (int) config('otp.max_attempts', 5))) {
                    $otp->delete();
                    throw ValidationException::withMessages(['otp' => ['تم تجاوز عدد المحاولات. اطلب كودًا جديدًا.']]);
                }
                throw ValidationException::withMessages(['otp' => ['كود التحقق غير صحيح.']]);
            }

            $otp->delete();
        });
    }
}
