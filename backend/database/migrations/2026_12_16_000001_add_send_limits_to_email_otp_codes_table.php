<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // Per-email send limits for OTP codes: a 60-second resend cooldown and a daily cap (EmailOtpService::issue).
    public function up(): void
    {
        Schema::table('email_otp_codes', function (Blueprint $table): void {
            $table->timestamp('last_sent_at')->nullable()->after('expires_at');
            $table->unsignedInteger('sends_today')->default(0)->after('last_sent_at');
            $table->timestamp('sends_today_resets_at')->nullable()->after('sends_today');
        });
    }

    public function down(): void
    {
        Schema::table('email_otp_codes', function (Blueprint $table): void {
            $table->dropColumn(['last_sent_at', 'sends_today', 'sends_today_resets_at']);
        });
    }
};
