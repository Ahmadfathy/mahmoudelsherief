<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\User;
use App\Services\SiteSettingsService;
use Database\Seeders\SiteSettingsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SiteSettingsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(SiteSettingsSeeder::class);
        Setting::create(['key' => 'internal_note', 'value' => 'secret', 'is_public' => false]);
        app(SiteSettingsService::class)->forgetCache();
    }

    private function actAsAdmin(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']), ['role:admin']);
    }

    private function patchSettings(array $settings)
    {
        return $this->patchJson('/api/v1/admin/settings', ['settings' => $settings]);
    }

    public function test_public_endpoint_returns_only_public_settings(): void
    {
        $this->getJson('/api/v1/settings/public')
            ->assertOk()
            ->assertExactJson(['gtm_container_id' => null, 'tracking_enabled' => false]);
    }

    public function test_admin_get_returns_all_settings_including_private_ones(): void
    {
        $this->actAsAdmin();

        $this->getJson('/api/v1/admin/settings')
            ->assertOk()
            ->assertExactJson(['gtm_container_id' => null, 'internal_note' => 'secret', 'tracking_enabled' => false]);
    }

    public function test_admin_patch_updates_valid_settings_and_public_endpoint_sees_them(): void
    {
        $this->actAsAdmin();

        $this->patchSettings(['gtm_container_id' => 'GTM-AB12CD3', 'tracking_enabled' => true])
            ->assertOk()
            ->assertJson(['gtm_container_id' => 'GTM-AB12CD3', 'tracking_enabled' => true]);

        $this->assertSame('true', Setting::where('key', 'tracking_enabled')->value('value'));
        // The 60-second cache is cleared on save, so the change is visible right away.
        $this->getJson('/api/v1/settings/public')
            ->assertExactJson(['gtm_container_id' => 'GTM-AB12CD3', 'tracking_enabled' => true]);
    }

    public function test_gtm_id_is_trimmed_and_uppercased(): void
    {
        $this->actAsAdmin();

        $this->patchSettings(['gtm_container_id' => '  gtm-ab12cd3 '])->assertOk()->assertJson(['gtm_container_id' => 'GTM-AB12CD3']);
    }

    public function test_string_false_turns_tracking_off(): void
    {
        $this->actAsAdmin();
        $this->patchSettings(['tracking_enabled' => true])->assertOk();

        // "false" is truthy in PHP; it must still mean off.
        $this->patchSettings(['tracking_enabled' => 'false'])->assertOk()->assertJson(['tracking_enabled' => false]);
        $this->patchSettings(['tracking_enabled' => 'maybe'])->assertStatus(422)->assertJsonValidationErrors('settings.tracking_enabled');
    }

    public function test_non_admin_patch_is_forbidden(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'student']), ['role:student']);

        $this->patchSettings(['tracking_enabled' => true])->assertForbidden();
        $this->getJson('/api/v1/admin/settings')->assertForbidden();
        $this->assertSame('false', Setting::where('key', 'tracking_enabled')->value('value'));
    }

    public function test_guest_patch_is_unauthorized(): void
    {
        $this->patchSettings(['tracking_enabled' => true])->assertUnauthorized();
    }

    public function test_invalid_gtm_id_is_422_with_arabic_message_and_saves_nothing(): void
    {
        $this->actAsAdmin();

        foreach (['UA-12345-1', 'GTM-', 'GTM-AB 12', 'G-ABC123', 'GTM-ABC"><script>'] as $bad) {
            $errors = $this->patchSettings(['tracking_enabled' => true, 'gtm_container_id' => $bad])
                ->assertStatus(422)
                ->json('errors');
            $this->assertSame(['معرف GTM غير صحيح. المفترض يبدأ بـ GTM- ويحتوي أحرف كبيرة وأرقام.'], $errors['settings.gtm_container_id'], $bad);
        }
        $this->patchSettings(['gtm_container_id' => ['GTM-ABC']])->assertStatus(422);

        // tracking_enabled came first in the request but was not saved either.
        $this->assertSame('false', Setting::where('key', 'tracking_enabled')->value('value'));
        $this->assertNull(Setting::where('key', 'gtm_container_id')->value('value'));
    }

    public function test_setting_to_null_clears_the_value(): void
    {
        $this->actAsAdmin();
        $this->patchSettings(['gtm_container_id' => 'GTM-AB12CD3'])->assertOk();

        $this->patchSettings(['gtm_container_id' => null])->assertOk()->assertJson(['gtm_container_id' => null]);
        $this->assertNull(Setting::where('key', 'gtm_container_id')->value('value'));
        $this->patchSettings(['gtm_container_id' => ''])->assertOk()->assertJson(['gtm_container_id' => null]);
    }

    public function test_non_whitelisted_keys_are_ignored_silently(): void
    {
        $this->actAsAdmin();

        $this->patchSettings(['internal_note' => 'hacked', 'new_key' => 'x', 'tracking_enabled' => true])
            ->assertOk()
            ->assertJsonMissingPath('new_key')
            ->assertJson(['internal_note' => 'secret', 'tracking_enabled' => true]);
        $this->assertDatabaseMissing('settings', ['key' => 'new_key']);
    }

    public function test_missing_settings_payload_is_422(): void
    {
        $this->actAsAdmin();

        $this->patchJson('/api/v1/admin/settings', [])->assertStatus(422)->assertJsonValidationErrors('settings');
    }

    public function test_seeder_is_idempotent_and_keeps_saved_values(): void
    {
        $this->actAsAdmin();
        $this->patchSettings(['gtm_container_id' => 'GTM-AB12CD3', 'tracking_enabled' => true])->assertOk();

        $this->seed(SiteSettingsSeeder::class);

        $this->assertSame(2, Setting::whereIn('key', ['gtm_container_id', 'tracking_enabled'])->count());
        $this->getJson('/api/v1/settings/public')->assertExactJson(['gtm_container_id' => 'GTM-AB12CD3', 'tracking_enabled' => true]);
    }

    public function test_unseeded_database_still_serves_defaults_and_saves_public_rows(): void
    {
        Setting::query()->delete();
        app(SiteSettingsService::class)->forgetCache();

        $this->getJson('/api/v1/settings/public')->assertExactJson(['gtm_container_id' => null, 'tracking_enabled' => false]);

        $this->actAsAdmin();
        $this->patchSettings(['gtm_container_id' => 'GTM-AB12CD3'])->assertOk();
        $this->assertTrue(Setting::where('key', 'gtm_container_id')->value('is_public'));
    }
}
