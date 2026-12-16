<?php

return [
    'email_enabled' => (bool) env('EMAIL_OTP_ENABLED', false),
    'expires_minutes' => (int) env('EMAIL_OTP_EXPIRES_MINUTES', 10),
    'max_attempts' => (int) env('EMAIL_OTP_MAX_ATTEMPTS', 5),
];
