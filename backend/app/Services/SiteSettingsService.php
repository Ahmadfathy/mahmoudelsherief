<?php

namespace App\Services;

use App\Models\Setting;
use Illuminate\Support\Facades\Cache;

/**
 * Key-value site settings. Values are stored as text; keys listed in KNOWN carry their type and
 * visibility, so a known key behaves the same whether or not its row was seeded.
 *
 * Reads are cached in memory for the request and in the cache store for CACHE_TTL seconds;
 * set() clears both, so an admin's change is visible on the next request.
 */
class SiteSettingsService
{
    public const CACHE_KEY = 'site-settings';

    private const CACHE_TTL = 60;

    /** @var array<string, array{default: mixed, type: 'string'|'bool', public: bool}> */
    public const KNOWN = [
        'gtm_container_id' => ['default' => null, 'type' => 'string', 'public' => true],
        'tracking_enabled' => ['default' => false, 'type' => 'bool', 'public' => true],
    ];

    /** @var array<string, array{value: ?string, is_public: bool}>|null */
    private ?array $rows = null;

    public function get(string $key, $default = null)
    {
        $row = $this->rows()[$key] ?? null;
        if ($row === null) {
            return $default ?? (self::KNOWN[$key]['default'] ?? null);
        }

        return $this->cast($key, $row['value']);
    }

    public function set(string $key, $value): void
    {
        $stored = match (true) {
            $value === null => null,
            is_bool($value) => $value ? 'true' : 'false',
            is_array($value) => json_encode($value, JSON_UNESCAPED_UNICODE),
            default => (string) $value,
        };

        $setting = Setting::query()->firstOrNew(['key' => $key]);
        if (! $setting->exists) {
            // An unseeded known key still gets its intended visibility (e.g. the GTM id stays public).
            $setting->is_public = self::KNOWN[$key]['public'] ?? false;
        }
        $setting->value = $stored;
        $setting->save();

        $this->forgetCache();
    }

    /** @return array<string, mixed> only the keys with is_public = true, plus unseeded public defaults */
    public function publicSettings(): array
    {
        return $this->collect(publicOnly: true);
    }

    /** @return array<string, mixed> every setting, for the admin panel */
    public function allForAdmin(): array
    {
        return $this->collect(publicOnly: false);
    }

    public function forgetCache(): void
    {
        $this->rows = null;
        Cache::forget(self::CACHE_KEY);
    }

    private function collect(bool $publicOnly): array
    {
        $result = [];
        foreach (self::KNOWN as $key => $meta) {
            if (! $publicOnly || $meta['public']) {
                $result[$key] = $meta['default'];
            }
        }
        foreach ($this->rows() as $key => $row) {
            if ($publicOnly && ! $row['is_public']) {
                unset($result[$key]); // a row can override a known key's visibility

                continue;
            }
            $result[$key] = $this->cast($key, $row['value']);
        }
        ksort($result);

        return $result;
    }

    private function cast(string $key, ?string $value): mixed
    {
        if ((self::KNOWN[$key]['type'] ?? 'string') === 'bool') {
            return filter_var($value, FILTER_VALIDATE_BOOLEAN);
        }

        return $value;
    }

    /** @return array<string, array{value: ?string, is_public: bool}> */
    private function rows(): array
    {
        return $this->rows ??= Cache::remember(self::CACHE_KEY, self::CACHE_TTL, fn () => Setting::query()
            ->get(['key', 'value', 'is_public'])
            ->mapWithKeys(fn (Setting $setting) => [$setting->key => ['value' => $setting->value, 'is_public' => $setting->is_public]])
            ->all());
    }
}
