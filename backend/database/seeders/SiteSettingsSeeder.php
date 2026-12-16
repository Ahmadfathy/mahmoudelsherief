<?php

namespace Database\Seeders;

use App\Models\Setting;
use App\Services\SiteSettingsService;
use Illuminate\Database\Seeder;

/**
 * Inserts the default settings rows. Safe to run repeatedly: an existing row keeps its value
 * (so re-seeding never switches tracking off or wipes the GTM id); only is_public is re-asserted.
 */
class SiteSettingsSeeder extends Seeder
{
    public function run(): void
    {
        $defaults = [
            'gtm_container_id' => ['value' => null, 'is_public' => true],
            'tracking_enabled' => ['value' => 'false', 'is_public' => true],
        ];

        foreach ($defaults as $key => $row) {
            $setting = Setting::query()->firstOrNew(['key' => $key]);
            if (! $setting->exists) {
                $setting->value = $row['value'];
            }
            $setting->is_public = $row['is_public'];
            $setting->save();
        }

        app(SiteSettingsService::class)->forgetCache();
    }
}
