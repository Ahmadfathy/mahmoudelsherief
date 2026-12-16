<?php

namespace App\Services;

use App\Models\Course;
use App\Models\DiscountCode;
use App\Models\Lesson;
use App\Models\Payment;
use App\Models\Subscription;
use App\Models\Testimonial;
use App\Models\User;

class DashboardService
{
    public function statistics(): array
    {
        $monthStart = now()->startOfMonth();
        $monthEnd = now()->endOfMonth();

        return [
            'students' => [
                'total' => User::query()->where('role', 'student')->count(),
                'active' => Subscription::query()
                    ->where('status', 'approved')
                    ->where(fn ($query) => $query->whereNull('starts_at')->orWhere('starts_at', '<=', now()))
                    ->where(fn ($query) => $query->whereNull('expires_at')->orWhere('expires_at', '>', now()))
                    ->count(),
                'pendingVerification' => User::query()->where('role', 'student')->whereNull('email_verified_at')->count(),
                'newThisMonth' => User::query()->where('role', 'student')->whereBetween('created_at', [$monthStart, $monthEnd])->count(),
            ],
            'courses' => [
                'total' => Course::query()->count(),
                'active' => Course::query()->where('is_published', true)->count(),
                'totalLessons' => Lesson::query()->count(),
                'totalHours' => round((float) Lesson::query()->sum('duration_seconds') / 3600, 1),
            ],
            'payments' => [
                'pending' => Payment::query()->where('status', 'pending')->count(),
                'verifiedThisMonth' => Payment::query()->where('status', 'verified')->whereBetween('verified_at', [$monthStart, $monthEnd])->count(),
                'rejectedThisMonth' => Payment::query()->where('status', 'rejected')->whereBetween('updated_at', [$monthStart, $monthEnd])->count(),
                'totalRevenue' => (float) Payment::query()->where('status', 'verified')->sum('amount'),
            ],
            'discountCodes' => [
                'active' => DiscountCode::query()
                    ->where('is_active', true)
                    ->count(),
                'usedThisMonth' => Payment::query()->whereNotNull('discount_code_id')->whereBetween('created_at', [$monthStart, $monthEnd])->count(),
                'totalSavings' => (float) Payment::query()->where('status', 'verified')->sum('discount_amount'),
            ],
            'testimonials' => [
                'total' => Testimonial::query()->count(),
                'published' => Testimonial::query()->where('is_published', true)->count(),
                'pendingModeration' => Testimonial::query()->where('is_published', false)->count(),
            ],
        ];
    }
}
