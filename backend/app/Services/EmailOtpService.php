<?php

namespace App\Services;

use App\Exceptions\OtpDeliveryException;
use App\Exceptions\OtpSendLimitException;
use App\Mail\OtpCodeMail;
use App\Models\EmailOtpCode;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;
use Throwable;

class EmailOtpService
{
    /** Minimum gap between two codes for the same email + purpose. */
    public const RESEND_COOLDOWN_SECONDS = 60;

    /** Codes per email + purpose per day (the day ends at midnight, app timezone). */
    public const DAILY_SEND_LIMIT = 10;

    /**
     * The fixed development code is only ever used locally / in tests with EMAIL_OTP_ENABLED=false.
     * Anywhere else a random code is generated and emailed, whatever the config says
     * (AppServiceProvider also refuses to boot a non-local app with OTP disabled).
     */
    public static function usesFixedCode(): bool
    {
        return ! config('otp.email_enabled') && app()->environment('local', 'testing');
    }

    /**
     * Stores a new code (replacing the previous one) and queues the email.
     *
     * @throws OtpSendLimitException within the cooldown or over the daily cap (nothing is changed then)
     * @throws OtpDeliveryException if the email can't be queued (this send isn't counted then)
     */
    public function issue(string $email, string $purpose): void
    {
        $email = strtolower(trim($email));
        $fixedCode = self::usesFixedCode();
        $code = $fixedCode ? '00000' : str_pad((string) random_int(0, 99999), 5, '0', STR_PAD_LEFT);
        $expiresMinutes = max(1, (int) config('otp.expires_minutes', 10));

        // 1. Limits + new code, committed before anything is queued. The row lock makes two concurrent
        //    resends serialize, so both can't pass the cooldown check.
        [$otp, $previousSentAt] = DB::transaction(function () use ($email, $purpose, $code, $expiresMinutes): array {
            $now = now();
            $otp = EmailOtpCode::query()
                ->where('email', $email)
                ->where('purpose', $purpose)
                ->lockForUpdate()
                ->first()
                ?? new EmailOtpCode(['email' => $email, 'purpose' => $purpose, 'attempts' => 0, 'sends_today' => 0]);

            if ($otp->last_sent_at && $otp->last_sent_at->gt($now->copy()->subSeconds(self::RESEND_COOLDOWN_SECONDS))) {
                throw OtpSendLimitException::cooldown(
                    self::RESEND_COOLDOWN_SECONDS - (int) $otp->last_sent_at->diffInSeconds($now, true)
                );
            }

            if (! $otp->sends_today_resets_at || $otp->sends_today_resets_at->lte($now)) {
                $otp->sends_today = 0;
                $otp->sends_today_resets_at = $now->copy()->addDay()->startOfDay();
            }

            if ($otp->sends_today >= self::DAILY_SEND_LIMIT) {
                throw OtpSendLimitException::dailyCap((int) ceil($now->diffInSeconds($otp->sends_today_resets_at, true)));
            }

            $previousSentAt = $otp->last_sent_at;
            // `attempts` is deliberately left as it is: a resend doesn't give fresh guesses.
            $otp->forceFill([
                'code_hash' => Hash::make($code),
                'expires_at' => $now->copy()->addMinutes($expiresMinutes),
                'last_sent_at' => $now,
                'sends_today' => $otp->sends_today + 1,
            ])->save();

            return [$otp, $previousSentAt];
        });

        if ($fixedCode) {
            // Never echoed in API responses; local developers read it from storage/logs/laravel.log.
            Log::info("[dev OTP] {$purpose} code for {$email}: {$code}");

            return;
        }

        // 2. Queue the email (OtpCodeMail is ShouldQueue): no SMTP call inside the request or a DB transaction.
        //    SMTP failures happen in the worker, which retries and finally records the job in failed_jobs.
        try {
            Mail::to($email)->send(new OtpCodeMail($code, $purpose, $expiresMinutes));
        } catch (Throwable $e) {
            Log::error('OTP email could not be queued.', ['purpose' => $purpose, 'error' => $e->getMessage()]);
            // Don't count a send that never left, so the student can retry right away.
            $otp->forceFill(['last_sent_at' => $previousSentAt, 'sends_today' => max(0, $otp->sends_today - 1)])->save();

            throw new OtpDeliveryException($e);
        }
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

            // Expired / locked rows are kept (not deleted) so the send cooldown and daily cap survive;
            // app:cleanup-expired-otp-codes removes them once their daily window is over.
            if (! $otp || $otp->expires_at->isPast() || $otp->code_hash === '') {
                return 'expired';
            }

            if (! Hash::check($code, $otp->code_hash)) {
                $otp->increment('attempts');
                if ($otp->attempts >= max(1, (int) config('otp.max_attempts', 5))) {
                    // Kill the code. The next code (subject to the cooldown/cap) starts with fresh attempts.
                    $otp->forceFill(['code_hash' => '', 'attempts' => 0, 'expires_at' => now()->subSecond()])->save();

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
