<?php

namespace App\Console\Commands;

use App\Models\EmailOtpCode;
use Illuminate\Console\Command;

class CleanupExpiredOtpCodes extends Command
{
    protected $signature = 'app:cleanup-expired-otp-codes';

    protected $description = 'Delete expired OTP code rows';

    public function handle(): int
    {
        // An expired row still carries the email's daily send count (EmailOtpService::issue), so it is
        // only deleted once that day is over too; deleting it earlier would reset the daily cap.
        $deleted = EmailOtpCode::query()
            ->where('expires_at', '<', now())
            ->where(fn ($q) => $q->whereNull('sends_today_resets_at')->orWhere('sends_today_resets_at', '<=', now()))
            ->delete();

        $this->info("Deleted {$deleted} expired OTP codes.");

        return self::SUCCESS;
    }
}
