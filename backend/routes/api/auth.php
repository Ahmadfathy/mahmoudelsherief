<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\PasswordRecoveryController;
use App\Http\Controllers\Api\ProfileController;
use Illuminate\Support\Facades\Route;

Route::prefix('auth')->group(function (): void {
    Route::post('register', [AuthController::class, 'register'])->middleware('throttle:6,1');
    Route::post('verify-registration', [AuthController::class, 'verifyRegistration'])->middleware('throttle:10,1');
    Route::post('resend-registration-otp', [AuthController::class, 'resendRegistrationOtp'])->middleware('throttle:3,1');
    Route::post('login', [AuthController::class, 'login'])->middleware('throttle:10,1');
    Route::post('forgot-password', [PasswordRecoveryController::class, 'requestOtp'])->middleware('throttle:5,1');
    Route::post('reset-password', [PasswordRecoveryController::class, 'reset'])->middleware('throttle:10,1');
    Route::post('logout', [AuthController::class, 'logout'])->middleware('auth:sanctum');
});

Route::get('me', [AuthController::class, 'me'])->middleware('auth:sanctum');

Route::prefix('profile')->middleware('auth:sanctum')->group(function (): void {
    Route::patch('/', [ProfileController::class, 'update']);
    Route::put('password', [ProfileController::class, 'updatePassword']);
});
