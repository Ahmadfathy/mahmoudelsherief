<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

/** The code email couldn't even be queued (e.g. the queue store is unreachable). Rendered as 503. */
class OtpDeliveryException extends RuntimeException
{
    public function __construct(?\Throwable $previous = null)
    {
        parent::__construct('تعذر إرسال الكود الآن، حاول مرة أخرى بعد قليل.', 0, $previous);
    }

    public function render(): JsonResponse
    {
        return response()->json(['message' => $this->getMessage(), 'code' => 'otp_delivery_failed'], 503);
    }
}
