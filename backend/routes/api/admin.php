<?php

use App\Http\Controllers\Api\Admin\CourseController;
use App\Http\Controllers\Api\Admin\CourseUnitController;
use App\Http\Controllers\Api\Admin\DashboardController;
use App\Http\Controllers\Api\Admin\DiscountCodeController;
use App\Http\Controllers\Api\Admin\LessonController;
use App\Http\Controllers\Api\Admin\PaymentController;
use App\Http\Controllers\Api\Admin\SettingsController;
use App\Http\Controllers\Api\Admin\SubscriptionController;
use App\Http\Controllers\Api\Admin\TestimonialController;
use App\Http\Controllers\Api\Admin\UserController;
use Illuminate\Support\Facades\Route;

Route::prefix('admin')->middleware(['auth:sanctum', 'admin'])->group(function (): void {
    Route::get('dashboard', DashboardController::class);
    Route::apiResource('courses', CourseController::class);
    Route::apiResource('discount-codes', DiscountCodeController::class)->except('show');
    Route::apiResource('testimonials', TestimonialController::class)->except(['show', 'create', 'edit']);
    Route::post('courses/{course}/units', [CourseUnitController::class, 'store']);
    // Must stay above courses/{course}/units/{unit}, or "reorder" would be bound as a unit id.
    Route::put('courses/{course}/units/reorder', [CourseUnitController::class, 'reorder']);
    Route::put('courses/{course}/units/{unit}', [CourseUnitController::class, 'update']);
    Route::delete('courses/{course}/units/{unit}', [CourseUnitController::class, 'destroy']);
    Route::post('units/{unit}/lessons', [LessonController::class, 'store']);
    Route::put('units/{unit}/lessons/reorder', [LessonController::class, 'reorder']);
    Route::put('lessons/{lesson}', [LessonController::class, 'update']);
    Route::delete('lessons/{lesson}', [LessonController::class, 'destroy']);
    Route::get('subscriptions', [SubscriptionController::class, 'index']);
    Route::patch('subscriptions/{subscription}/approve', [SubscriptionController::class, 'approve']);
    Route::patch('subscriptions/{subscription}/reject', [SubscriptionController::class, 'reject']);
    Route::get('payments', [PaymentController::class, 'index']);
    Route::get('payments/{payment}/receipt', [PaymentController::class, 'receipt']);
    Route::patch('payments/{payment}/verify', [PaymentController::class, 'verify']);
    Route::patch('payments/{payment}/reject', [PaymentController::class, 'reject']);
    Route::get('users', [UserController::class, 'index']);
    Route::post('users', [UserController::class, 'store']);
    Route::patch('users/{user}', [UserController::class, 'update']);
    Route::delete('users/{user}', [UserController::class, 'destroy']);
    Route::get('settings', [SettingsController::class, 'index']);
    Route::patch('settings', [SettingsController::class, 'update']);
});
