<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Services\PaymentService;
use Illuminate\Http\Request;

class PaymentController extends Controller
{
    public function index(Request $request, PaymentService $service)
    {
        return response()->json([
            'payments' => $service->forUser($request->user()),
        ]);
    }

    public function store(Request $request, PaymentService $service)
    {
        $data = $request->validate([
            'course_id' => ['required', 'integer', 'exists:courses,id'],
            'method' => ['required', 'in:vodafone_cash,instapay'],
            'coupon_code' => ['nullable', 'string', 'max:80'],
            'sender_phone' => ['nullable', 'string', 'max:30'],
            'transaction_reference' => ['nullable', 'string', 'max:255'],
            'receipt' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
        ]);

        $course = Course::findOrFail($data['course_id']);
        $payment = $service->submit($request->user(), $course, $data, $request->file('receipt'));

        return response()->json(['message' => 'Payment submitted for review.', 'payment' => $payment->load('course')], 201);
    }
}
