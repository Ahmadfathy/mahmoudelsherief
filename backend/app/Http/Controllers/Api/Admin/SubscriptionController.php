<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Subscription;
use App\Services\SubscriptionService;
use Illuminate\Http\Request;

class SubscriptionController extends Controller
{
    public function index(Request $request, SubscriptionService $service)
    {
        return response()->json($service->adminList($request->string('status')->toString() ?: null));
    }

    public function approve(Request $request, Subscription $subscription, SubscriptionService $service)
    {
        $data = $request->validate([
            'starts_at' => ['nullable', 'date'],
            'expires_at' => ['nullable', 'date', 'after:starts_at'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        return response()->json(['message' => 'Subscription approved.', 'subscription' => $service->approve($request->user(), $subscription, $data)]);
    }

    public function reject(Request $request, Subscription $subscription, SubscriptionService $service)
    {
        $data = $request->validate(['notes' => ['nullable', 'string', 'max:2000']]);

        return response()->json(['message' => 'Subscription rejected.', 'subscription' => $service->reject($subscription, $data['notes'] ?? null, $request->user())]);
    }
}
