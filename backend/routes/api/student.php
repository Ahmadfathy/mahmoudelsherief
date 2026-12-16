<?php

use App\Http\Controllers\Api\CourseController;
use App\Http\Controllers\Api\DiscountCodeController;
use App\Http\Controllers\Api\MediaController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\ProgressController;
use App\Http\Controllers\Api\StudentController;
use App\Http\Controllers\Api\SubscriptionController;
use Illuminate\Support\Facades\Route;

Route::get('courses', [CourseController::class, 'index']);
Route::get('courses/{course:slug}', [CourseController::class, 'show']);
Route::get('lessons/{lesson}/preview-video', [MediaController::class, 'previewLessonVideo']);

Route::middleware('auth:sanctum')->group(function (): void {
    Route::get('my-courses', [StudentController::class, 'myCourses']);
    Route::get('my-courses/{course:slug}', [StudentController::class, 'course']);

    Route::get('subscriptions', [SubscriptionController::class, 'index']);
    Route::post('subscriptions', [SubscriptionController::class, 'store']);

    Route::get('payments', [PaymentController::class, 'index']);
    Route::post('payments', [PaymentController::class, 'store']);
    Route::post('discount-codes/validate', [DiscountCodeController::class, 'validateCode']);

    Route::get('courses/{course}/progress', [ProgressController::class, 'show']);
    Route::put('lessons/{lesson}/progress', [ProgressController::class, 'update']);
    Route::get('lessons/{lesson}/video', [MediaController::class, 'lessonVideo']);
    Route::get('lesson-resources/{resource}/download', [MediaController::class, 'lessonResource']);
});
