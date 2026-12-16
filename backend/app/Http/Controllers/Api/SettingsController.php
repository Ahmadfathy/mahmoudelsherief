<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\SiteSettingsService;

class SettingsController extends Controller
{
    public function publicIndex(SiteSettingsService $service)
    {
        return response()->json($service->publicSettings());
    }
}
