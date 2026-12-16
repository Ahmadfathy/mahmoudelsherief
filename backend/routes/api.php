<?php

use App\Http\Controllers\Api\HealthController;
use App\Http\Controllers\Api\SettingsController;
use App\Http\Controllers\Api\TestimonialController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    Route::get('health', HealthController::class);
    Route::get('testimonials', [TestimonialController::class, 'index']);
    Route::get('settings/public', [SettingsController::class, 'publicIndex']);

    require __DIR__.'/api/auth.php';
    require __DIR__.'/api/student.php';
    require __DIR__.'/api/admin.php';
});
