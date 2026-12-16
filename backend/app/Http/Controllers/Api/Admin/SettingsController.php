<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Services\SiteSettingsService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class SettingsController extends Controller
{
    /** Keys an admin may edit. Anything else in the request is ignored silently. */
    private const EDITABLE = ['gtm_container_id', 'tracking_enabled'];

    public function index(SiteSettingsService $service)
    {
        return response()->json($service->allForAdmin());
    }

    public function update(Request $request, SiteSettingsService $service)
    {
        $data = $request->validate([
            'settings' => ['required', 'array'],
            'settings.*' => ['nullable'],
        ], [
            'settings.required' => 'لا توجد إعدادات للحفظ.',
            'settings.array' => 'صيغة الإعدادات غير صحيحة.',
        ]);

        // Validate and normalize every key first, then write them together: one bad value saves nothing.
        $changes = [];
        foreach ($data['settings'] as $key => $value) {
            if (! in_array($key, self::EDITABLE, true)) {
                continue;
            }
            $changes[$key] = match ($key) {
                'gtm_container_id' => $this->normalizeGtmId($value),
                'tracking_enabled' => $this->normalizeBoolean($key, $value),
            };
        }

        DB::transaction(function () use ($changes, $service) {
            foreach ($changes as $key => $value) {
                $service->set($key, $value);
            }
        });

        return response()->json($service->allForAdmin());
    }

    private function normalizeGtmId(mixed $value): ?string
    {
        if ($value === null || (is_string($value) && trim($value) === '')) {
            return null; // clearing the id
        }
        // Pasted ids often come with spaces or in lower case; "gtm-abc123" is the same container as "GTM-ABC123".
        $id = is_string($value) ? strtoupper(trim($value)) : '';
        if (strlen($id) > 30 || ! preg_match('/^GTM-[A-Z0-9]+$/', $id)) {
            throw ValidationException::withMessages([
                'settings.gtm_container_id' => ['معرف GTM غير صحيح. المفترض يبدأ بـ GTM- ويحتوي أحرف كبيرة وأرقام.'],
            ]);
        }

        return $id;
    }

    private function normalizeBoolean(string $key, mixed $value): string
    {
        // Not a plain truthiness check: the string "false" is truthy in PHP and would switch tracking on.
        $bool = is_bool($value) ? $value : filter_var($value, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
        if ($bool === null) {
            throw ValidationException::withMessages([
                "settings.{$key}" => ['قيمة التفعيل غير صحيحة.'],
            ]);
        }

        return $bool ? 'true' : 'false';
    }
}
