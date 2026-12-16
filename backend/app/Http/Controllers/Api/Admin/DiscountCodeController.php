<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\DiscountCode;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class DiscountCodeController extends Controller
{
    public function index()
    {
        return response()->json(DiscountCode::query()
            ->with('course:id,title')
            ->withCount(['payments as usages_count' => fn ($query) => $query->whereIn('status', ['pending', 'verified'])])
            ->latest()->paginate(30));
    }

    public function store(Request $request)
    {
        $data = $this->validated($request);
        $data['created_by'] = $request->user()->id;
        $code = DiscountCode::create($data)->load('course:id,title');

        return response()->json(['message' => 'Discount code created.', 'discount_code' => $code], 201);
    }

    public function update(Request $request, DiscountCode $discountCode)
    {
        $discountCode->update($this->validated($request, $discountCode));

        return response()->json(['message' => 'Discount code updated.', 'discount_code' => $discountCode->fresh()->load('course:id,title')]);
    }

    public function destroy(DiscountCode $discountCode)
    {
        abort_if($discountCode->payments()->exists(), 409, 'Used discount codes cannot be deleted. Disable the code instead.');
        $discountCode->delete();

        return response()->json(['message' => 'Discount code deleted.']);
    }

    private function validated(Request $request, ?DiscountCode $discountCode = null): array
    {
        $request->merge(['code' => mb_strtoupper(trim((string) $request->input('code')))]);
        $data = $request->validate([
            'code' => ['required', 'string', 'max:80', Rule::unique('discount_codes', 'code')->ignore($discountCode?->id)],
            'type' => ['required', Rule::in(['percentage', 'fixed'])],
            'value' => ['required', 'numeric', 'min:0.01'],
            'course_id' => ['nullable', 'integer', 'exists:courses,id'],
            'min_amount' => ['nullable', 'numeric', 'min:0'],
            'max_discount' => ['nullable', 'numeric', 'min:0.01'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after:starts_at'],
            'usage_limit' => ['nullable', 'integer', 'min:1'],
            'per_user_limit' => ['required', 'integer', 'min:1'],
            'is_active' => ['required', 'boolean'],
        ]);
        if ($data['type'] === 'percentage' && (float) $data['value'] >= 100) {
            throw ValidationException::withMessages(['value' => ['نسبة الخصم يجب أن تكون أقل من 100%.']]);
        }

        return $data;
    }
}
