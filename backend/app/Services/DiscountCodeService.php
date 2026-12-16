<?php

namespace App\Services;

use App\Models\Course;
use App\Models\DiscountCode;
use App\Models\User;
use Illuminate\Validation\ValidationException;

class DiscountCodeService
{
    public function calculate(?string $code, Course $course, User $user): array
    {
        $original = $course->effectivePrice();
        if (! $code) {
            return ['discount_code' => null, 'original_amount' => $original, 'discount_amount' => 0.0, 'final_amount' => $original];
        }

        $discountCode = DiscountCode::query()->whereRaw('UPPER(code) = ?', [mb_strtoupper(trim($code))])->lockForUpdate()->first();
        if (! $discountCode || ! $discountCode->is_active) {
            $this->invalid('كود الخصم غير صالح أو غير مفعّل.');
        }
        if ($discountCode->starts_at && $discountCode->starts_at->isFuture()) {
            $this->invalid('كود الخصم لم يبدأ بعد.');
        }
        if ($discountCode->ends_at && $discountCode->ends_at->isPast()) {
            $this->invalid('انتهت صلاحية كود الخصم.');
        }
        if ($discountCode->course_id && $discountCode->course_id !== $course->id) {
            $this->invalid('كود الخصم غير متاح لهذا الكورس.');
        }
        if ($discountCode->min_amount !== null && $original < (float) $discountCode->min_amount) {
            $this->invalid('سعر الكورس أقل من الحد الأدنى لاستخدام الكود.');
        }

        $reserved = $discountCode->payments()->whereIn('status', ['pending', 'verified']);
        if ($discountCode->usage_limit !== null && (clone $reserved)->count() >= $discountCode->usage_limit) {
            $this->invalid('تم الوصول للحد الأقصى لاستخدام كود الخصم.');
        }
        if ((clone $reserved)->where('user_id', $user->id)->count() >= $discountCode->per_user_limit) {
            $this->invalid('استخدمت كود الخصم من قبل.');
        }

        $discount = $discountCode->type === 'percentage'
            ? $original * ((float) $discountCode->value / 100)
            : (float) $discountCode->value;
        if ($discountCode->max_discount !== null) {
            $discount = min($discount, (float) $discountCode->max_discount);
        }
        $discount = round(min($discount, $original), 2);
        $final = round($original - $discount, 2);
        if ($final < 1) {
            $this->invalid('قيمة الخصم يجب أن تترك مبلغًا نهائيًا لا يقل عن جنيه واحد.');
        }

        return ['discount_code' => $discountCode, 'original_amount' => $original, 'discount_amount' => $discount, 'final_amount' => $final];
    }

    private function invalid(string $message): never
    {
        throw ValidationException::withMessages(['coupon_code' => [$message]]);
    }
}
