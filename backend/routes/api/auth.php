<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\PasswordRecoveryController;
use App\Http\Controllers\Api\ProfileController;
use Illuminate\Support\Facades\Route;

Route::prefix('auth')->group(function (): void {
    // Named limiters (AppServiceProvider): each route has its own counter; OTP routes are keyed by email + IP.
    Route::post('register', [AuthController::class, 'register'])->middleware('throttle:auth-register');
    Route::post('verify-registration', [AuthController::class, 'verifyRegistration'])->middleware('throttle:otp-verify');
    Route::post('resend-registration-otp', [AuthController::class, 'resendRegistrationOtp'])->middleware('throttle:otp-resend');
    Route::post('login', [AuthController::class, 'login'])->middleware('throttle:auth-login');
    Route::post('forgot-password', [PasswordRecoveryController::class, 'requestOtp'])->middleware('throttle:password-forgot');
    Route::post('reset-password', [PasswordRecoveryController::class, 'reset'])->middleware('throttle:password-reset');
    Route::post('logout', [AuthController::class, 'logout'])->middleware('auth:sanctum');
});

Route::get('me', [AuthController::class, 'me'])->middleware('auth:sanctum');

Route::prefix('profile')->middleware('auth:sanctum')->group(function (): void {
    Route::patch('/', [ProfileController::class, 'update']);
    Route::put('password', [ProfileController::class, 'updatePassword']);
});
