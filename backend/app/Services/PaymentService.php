<?php

namespace App\Services;

use App\Models\Course;
use App\Models\Payment;
use App\Models\Subscription;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PaymentService
{
    public function __construct(private readonly DiscountCodeService $discountCodes) {}

    public function forUser(User $user): LengthAwarePaginator
    {
        return $user->payments()->with(['course', 'discountCode:id,code'])->latest()->paginate(20);
    }

    public function adminList(?string $status = null): LengthAwarePaginator
    {
        return Payment::query()
            ->with(['user:id,name,email,phone', 'course:id,title,slug', 'discountCode:id,code,type,value', 'verifier:id,name'])
            ->when($status, fn ($query) => $query->where('status', $status))
            ->latest()->paginate(30);
    }

    public function submit(User $user, Course $course, array $data, ?UploadedFile $receipt = null): Payment
    {
        abort_unless($course->is_published, 404);
        abort_if($course->effectivePrice() <= 0, 422, 'هذا الكورس مجاني ولا يحتاج إلى عملية دفع.');
        return DB::transaction(function () use ($user, $course, $data, $receipt) {
            // Already enrolled: a new payment would sit pending forever with no request to review.
            $alreadyApproved = Subscription::where('user_id', $user->id)
                ->where('course_id', $course->id)
                ->where('status', 'approved')
                ->exists();

            if ($alreadyApproved) {
                throw ValidationException::withMessages([
                    'course_id' => ['أنت مشترك بالفعل في هذا الكورس.'],
                ]);
            }

            $pricing = $this->discountCodes->calculate($data['coupon_code'] ?? null, $course, $user);
            $subscription = Subscription::firstOrCreate(
                ['user_id' => $user->id, 'course_id' => $course->id],
                ['status' => 'pending']
            );

            // A new payment after a rejection is a new attempt: reopen the request so admins can review it.
            // Approved subscriptions are active and are never reopened.
            if ($subscription->status === 'rejected') {
                $subscription->update([
                    'status' => 'pending',
                    'approved_by' => null,
                    'approved_at' => null,
                    'rejected_at' => null,
                    'notes' => null,
                ]);
            }

            return Payment::create([
                'user_id' => $user->id,
                'course_id' => $course->id,
                'subscription_id' => $subscription->id,
                'discount_code_id' => $pricing['discount_code']?->id,
                'method' => $data['method'],
                'amount' => $pricing['final_amount'],
                'original_amount' => $pricing['original_amount'],
                'discount_amount' => $pricing['discount_amount'],
                'currency' => $course->currency ?? 'EGP',
                'sender_phone' => $data['sender_phone'] ?? null,
                'transaction_reference' => $data['transaction_reference'] ?? null,
                'receipt_path' => $receipt?->store('payment-receipts', 'private_uploads'), // never publicly reachable
                'status' => 'pending',
            ])->load(['course', 'discountCode']);
        });
    }

    public function verify(User $admin, Payment $payment, array $data): Payment
    {
        DB::transaction(function () use ($admin, $payment, $data) {
            $payment->update([
                'status' => 'verified', 'verified_by' => $admin->id,
                'verified_at' => now(), 'admin_notes' => $data['admin_notes'] ?? null,
            ]);
            $subscription = Subscription::updateOrCreate(
                ['user_id' => $payment->user_id, 'course_id' => $payment->course_id],
                [
                    'status' => 'approved', 'starts_at' => now(),
                    'expires_at' => $data['expires_at'] ?? null,
                    'approved_by' => $admin->id, 'approved_at' => now(), 'rejected_at' => null,
                ]
            );
            $payment->update(['subscription_id' => $subscription->id]);
        });

        return $payment->fresh()->load(['user', 'course']);
    }

    public function reject(User $admin, Payment $payment, string $notes): Payment
    {
        $payment->update([
            'status' => 'rejected', 'verified_by' => $admin->id,
            'verified_at' => null, 'admin_notes' => $notes,
        ]);

        return $payment->fresh();
    }
}
