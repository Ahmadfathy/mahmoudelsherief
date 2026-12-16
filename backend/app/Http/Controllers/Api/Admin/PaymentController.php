<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Services\MediaService;
use App\Services\PaymentService;
use Illuminate\Http\Request;

class PaymentController extends Controller
{
    public function index(Request $request, PaymentService $service)
    {
        return response()->json($service->adminList($request->string('status')->toString() ?: null));
    }

    public function verify(Request $request, Payment $payment, PaymentService $service)
    {
        $data = $request->validate([
            'admin_notes' => ['nullable', 'string', 'max:2000'],
            'expires_at' => ['nullable', 'date', 'after:today'],
        ]);

        return response()->json(['message' => 'Payment verified and course access granted.', 'payment' => $service->verify($request->user(), $payment, $data)]);
    }

    public function reject(Request $request, Payment $payment, PaymentService $service)
    {
        $data = $request->validate(['admin_notes' => ['required', 'string', 'max:2000']]);

        return response()->json(['message' => 'Payment rejected.', 'payment' => $service->reject($request->user(), $payment, $data['admin_notes'])]);
    }

    public function receipt(Payment $payment, MediaService $service)
    {
        return $service->paymentReceipt($payment);
    }
}
