<?php

namespace App\Services;

use App\Models\Subscription;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class UserService
{
    public function createStudent(User $admin, array $data): array
    {
        return DB::transaction(function () use ($admin, $data): array {
            $user = User::create([
                'name' => $data['name'],
                'email' => strtolower($data['email']),
                'phone' => $data['phone'],
                'password' => $data['password'],
                'role' => 'student',
                'status' => $data['status'] ?? 'active',
            ]);
            $user->forceFill(['email_verified_at' => now()])->save();

            $subscription = null;
            if (! empty($data['course_id'])) {
                $subscription = Subscription::create([
                    'user_id' => $user->id,
                    'course_id' => $data['course_id'],
                    'status' => 'approved',
                    'starts_at' => $data['starts_at'] ?? now(),
                    'expires_at' => $data['expires_at'] ?? null,
                    'approved_by' => $admin->id,
                    'approved_at' => now(),
                    'notes' => 'تمت الإضافة والتفعيل من لوحة الأدمن.',
                ])->load('course:id,title,slug');
            }

            return ['user' => $user->fresh()->loadCount(['subscriptions', 'payments']), 'subscription' => $subscription];
        });
    }

    public function list(?string $role = null, ?string $status = null, ?string $search = null): LengthAwarePaginator
    {
        return User::query()
            ->withCount(['subscriptions', 'payments'])
            ->when($role, fn ($query) => $query->where('role', $role))
            ->when($status, fn ($query) => $query->where('status', $status))
            ->when($search, function ($query) use ($search) {
                $term = '%'.$search.'%';
                $query->where(fn ($inner) => $inner->where('name', 'like', $term)->orWhere('email', 'like', $term));
            })
            ->latest()->paginate(30);
    }

    public function updateByAdmin(User $admin, User $user, array $data): User
    {
        if ($user->is($admin) && (($data['role'] ?? 'admin') !== 'admin' || ($data['status'] ?? 'active') !== 'active')) {
            abort(422, 'You cannot remove your own admin access.');
        }

        $user->update($data);
        if (($data['status'] ?? null) === 'suspended') {
            $user->tokens()->delete();
        }

        return $user->fresh();
    }

    public function deleteStudent(User $admin, User $user): void
    {
        if ($user->is($admin) || $user->role !== 'student') {
            abort(422, 'لا يمكن حذف حساب أدمن من قائمة المشتركين.');
        }

        $receiptPaths = $user->payments()->whereNotNull('receipt_path')->pluck('receipt_path')->all();

        DB::transaction(function () use ($user): void {
            $user->tokens()->delete();
            DB::table('sessions')->where('user_id', $user->id)->delete();
            DB::table('password_reset_tokens')->where('email', $user->email)->delete();
            DB::table('email_otp_codes')->where('email', $user->email)->delete();
            $user->delete();
        });

        foreach ($receiptPaths as $path) {
            Storage::disk('public_uploads')->delete($path);
            Storage::disk('public')->delete($path);
        }
    }
}
