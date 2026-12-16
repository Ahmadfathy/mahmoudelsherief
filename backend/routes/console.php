<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Needs a cron entry running `php artisan schedule:run` every minute (see the production checklist).
Schedule::command('app:cleanup-unverified-accounts')->daily();
Schedule::command('app:cleanup-expired-otp-codes')->everyThirtyMinutes();
// Expired Sanctum tokens (admin sessions now expire after 12h) are rejected already; this just removes the rows.
Schedule::command('sanctum:prune-expired --hours=24')->daily();
