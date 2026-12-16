<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Services\DiscountCodeService;
use Illuminate\Http\Request;

class DiscountCodeController extends Controller
{
    public function validateCode(Request $request, DiscountCodeService $service)
    {
        $data = $request->validate([
            'code' => ['required', 'string', 'max:80'],
            'course_id' => ['required', 'integer', 'exists:courses,id'],
        ]);
        $pricing = $service->calculate($data['code'], Course::findOrFail($data['course_id']), $request->user());

        return response()->json([
            'message' => 'تم تطبيق كود الخصم.',
            'code' => $pricing['discount_code']->code,
            'original_amount' => $pricing['original_amount'],
            'discount_amount' => $pricing['discount_amount'],
            'final_amount' => $pricing['final_amount'],
            'currency' => 'EGP',
        ]);
    }
}
