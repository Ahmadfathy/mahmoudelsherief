<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Services\SubscriptionService;
use Illuminate\Http\Request;

class SubscriptionController extends Controller
{
    public function index(Request $request, SubscriptionService $service)
    {
        return response()->json([
            'subscriptions' => $service->forUser($request->user()),
        ]);
    }

    public function store(Request $request, SubscriptionService $service)
    {
        $data = $request->validate([
            'course_id' => ['required', 'integer', 'exists:courses,id'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $course = Course::findOrFail($data['course_id']);
        $subscription = $service->request($request->user(), $course, $data['notes'] ?? null);

        return response()->json(['message' => 'Subscription request submitted.', 'subscription' => $subscription->load('course')], $subscription->wasRecentlyCreated ? 201 : 200);
    }
}
