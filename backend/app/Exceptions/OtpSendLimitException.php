<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

/**
 * A code was asked for too soon (60-second cooldown) or too often today (daily cap).
 * Rendered as 429 with an Arabic message; `retry_after` (seconds) lets the client show a countdown.
 */
class OtpSendLimitException extends RuntimeException
{
    public function __construct(
        string $message,
        public readonly string $reason,
        public readonly int $retryAfter,
    ) {
        parent::__construct($message);
    }

    public static function cooldown(int $retryAfter): self
    {
        return new self('لازم تنتظر 60 ثانية قبل إعادة إرسال الكود.', 'otp_cooldown', max(1, $retryAfter));
    }

    public static function dailyCap(int $retryAfter): self
    {
        return new self('تم تجاوز الحد اليومي للكود. حاول غداً أو تواصل مع الدعم.', 'otp_daily_limit', max(1, $retryAfter));
    }

    public function render(): JsonResponse
    {
        return response()->json(
            ['message' => $this->getMessage(), 'code' => $this->reason, 'retry_after' => $this->retryAfter],
            429,
            ['Retry-After' => (string) $this->retryAfter],
        );
    }
}
