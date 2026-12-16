<?php

namespace App\Services;

use App\Models\Course;
use App\Models\Subscription;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;

class SubscriptionService
{
    public function forUser(User $user): Collection
    {
        return $user->subscriptions()->with('course')->latest()->get();
    }

    public function adminList(?string $status = null): LengthAwarePaginator
    {
        return Subscription::query()
            ->with(['user:id,name,email,phone', 'course:id,title,slug', 'approver:id,name'])
            ->when($status, fn ($query) => $query->where('status', $status))
            ->latest()->paginate(30);
    }

    public function request(User $user, Course $course, ?string $notes = null): Subscription
    {
        abort_unless($course->is_published, 404);
        $subscription = Subscription::firstOrNew(['user_id' => $user->id, 'course_id' => $course->id]);

        if ($subscription->exists && $subscription->status === 'approved' && $subscription->isActive()) {
            abort(409, 'Subscription is already active.');
        }

        $subscription->fill([
            'status' => 'pending', 'notes' => $notes, 'approved_by' => null,
            'approved_at' => null, 'rejected_at' => null,
        ])->save();

        return $subscription->load('course');
    }

    public function approve(User $admin, Subscription $subscription, array $data): Subscription
    {
        $subscription->update([
            'status' => 'approved',
            'starts_at' => $data['starts_at'] ?? now(),
            'expires_at' => $data['expires_at'] ?? null,
            'approved_by' => $admin->id,
            'approved_at' => now(),
            'rejected_at' => null,
            'notes' => $data['notes'] ?? $subscription->notes,
        ]);

        return $subscription->fresh()->load(['user', 'course']);
    }

    public function reject(Subscription $subscription, ?string $notes = null): Subscription
    {
        $subscription->update([
            'status' => 'rejected', 'approved_by' => null, 'approved_at' => null,
            'rejected_at' => now(), 'notes' => $notes ?? $subscription->notes,
        ]);

        return $subscription->fresh();
    }
}
