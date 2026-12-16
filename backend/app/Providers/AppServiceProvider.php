<?php

namespace App\Providers;

use App\Services\SiteSettingsService;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use RuntimeException;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // One instance per request, so its in-memory settings cache is shared by everything that reads it.
        $this->app->scoped(SiteSettingsService::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->ensureOtpIsEnabledOutsideLocal();
        $this->configureAuthRateLimiters();
    }

    /**
     * The fixed development code (00000) must never be reachable on a real deployment: with it, anyone who
     * knows an email could verify or reset that account. Fail loudly instead of running misconfigured.
     */
    private function ensureOtpIsEnabledOutsideLocal(): void
    {
        if (! $this->app->environment('local', 'testing') && ! config('otp.email_enabled')) {
            throw new RuntimeException('OTP must be enabled in non-local environments (set EMAIL_OTP_ENABLED=true).');
        }
    }

    /**
     * One named limiter per auth route. The plain `throttle:N,1` middleware keys on domain|IP only, so all
     * auth routes shared a single counter (e.g. two wrong codes + one resend already hit the resend limit).
     * Named limiters are stored under their own name, so each route counts separately.
     */
    private function configureAuthRateLimiters(): void
    {
        $byEmailAndIp = fn (Request $request): string => strtolower(trim((string) $request->input('email'))).'|'.$request->ip();

        RateLimiter::for('auth-register', fn (Request $request) => Limit::perMinute(6)->by($request->ip()));
        RateLimiter::for('auth-login', fn (Request $request) => Limit::perMinute(10)->by($request->ip()));
        RateLimiter::for('otp-verify', fn (Request $request) => Limit::perMinute(10)->by($byEmailAndIp($request)));
        RateLimiter::for('otp-resend', fn (Request $request) => Limit::perMinute(3)->by($byEmailAndIp($request)));
        RateLimiter::for('password-forgot', fn (Request $request) => Limit::perMinute(5)->by($byEmailAndIp($request)));
        RateLimiter::for('password-reset', fn (Request $request) => Limit::perMinute(10)->by($byEmailAndIp($request)));
    }
}
