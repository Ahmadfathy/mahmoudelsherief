<?php

namespace App\Console\Commands;

use App\Models\EmailOtpCode;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class CleanupUnverifiedAccounts extends Command
{
    protected $signature = 'app:cleanup-unverified-accounts {--days=7}';

    protected $description = 'Delete unverified student accounts older than N days';

    public function handle(): int
    {
        $days = max(1, (int) $this->option('days'));
        $cutoff = now()->subDays($days);

        // Only students who never finished registration. Admin-created students are verified on creation;
        // anything with a payment or subscription is kept regardless, as a safety net.
        $query = User::query()
            ->where('role', 'student')
            ->whereNull('email_verified_at')
            ->where('created_at', '<', $cutoff)
            ->whereDoesntHave('payments')
            ->whereDoesntHave('subscriptions');

        $deleted = 0;
        $query->select(['id', 'email'])->chunkById(500, function ($users) use (&$deleted): void {
            DB::transaction(function () use ($users, &$deleted): void {
                $ids = $users->pluck('id');
                // Their pending codes and any tokens go too, so the email can register again cleanly.
                EmailOtpCode::query()->whereIn('email', $users->pluck('email'))->delete();
                DB::table('personal_access_tokens')
                    ->where('tokenable_type', User::class)
                    ->whereIn('tokenable_id', $ids)
                    ->delete();
                $deleted += User::query()->whereIn('id', $ids)->delete();
            });
        });

        $this->info("Deleted {$deleted} unverified accounts older than {$cutoff->toDateString()}.");

        return self::SUCCESS;
    }
}
