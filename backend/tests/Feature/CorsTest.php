<?php

namespace Tests\Feature;

use Tests\TestCase;

/** CORS comes only from CORS_ALLOWED_ORIGINS: no hard-coded domains, no localhost wildcard. */
class CorsTest extends TestCase
{
    private ?string $previous = null;

    protected function setUp(): void
    {
        parent::setUp();
        $this->previous = $_ENV['CORS_ALLOWED_ORIGINS'] ?? null;
    }

    protected function tearDown(): void
    {
        $this->setOrigins($this->previous);
        parent::tearDown();
    }

    /** Re-reads the real config/cors.php with the given env value, as a fresh boot would. */
    private function setOrigins(?string $value): void
    {
        if ($value === null) {
            unset($_ENV['CORS_ALLOWED_ORIGINS'], $_SERVER['CORS_ALLOWED_ORIGINS']);
            putenv('CORS_ALLOWED_ORIGINS');
        } else {
            $_ENV['CORS_ALLOWED_ORIGINS'] = $_SERVER['CORS_ALLOWED_ORIGINS'] = $value;
            putenv("CORS_ALLOWED_ORIGINS={$value}");
        }
        if ($this->app) {
            config(['cors' => require config_path('cors.php')]);
        }
    }

    private function preflight(string $origin)
    {
        return $this->call('OPTIONS', '/api/v1/health', server: [
            'HTTP_ORIGIN' => $origin,
            'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'GET',
        ]);
    }

    public function test_listed_origin_gets_cors_headers(): void
    {
        $this->setOrigins('https://mahmoudelsherief.com, https://www.mahmoudelsherief.com/');

        $this->preflight('https://mahmoudelsherief.com')->assertHeader('Access-Control-Allow-Origin', 'https://mahmoudelsherief.com');
        $this->preflight('https://www.mahmoudelsherief.com')->assertHeader('Access-Control-Allow-Origin', 'https://www.mahmoudelsherief.com');
        $this->getJson('/api/v1/health', ['Origin' => 'https://mahmoudelsherief.com'])
            ->assertHeader('Access-Control-Allow-Origin', 'https://mahmoudelsherief.com');
    }

    /**
     * A foreign origin is never granted. With ONE allowed origin the CORS library always answers with that
     * origin (e.g. "https://mahmoudelsherief.com"), which a browser on another site rejects; with several it
     * sends no header at all. Either way the requesting origin never appears in Access-Control-Allow-Origin.
     */
    public function test_unlisted_origins_are_never_granted(): void
    {
        foreach (['https://mahmoudelsherief.com', 'https://mahmoudelsherief.com,https://www.mahmoudelsherief.com'] as $configured) {
            $this->setOrigins($configured);
            $this->assertUnlistedOriginsRejected();
        }
    }

    private function assertUnlistedOriginsRejected(): void
    {
        foreach ([
            'https://academy.cleverbusiness.net',
            'https://happytrip.cleverbusiness.net',
            'https://anything.cleverbusiness.net',
            'http://localhost:5173',          // localhost is no longer allowed unless listed
            'http://127.0.0.1:3000',
            'http://mahmoudelsherief.com',    // wrong scheme
            'https://mahmoudelsherief.com.evil.com',
        ] as $origin) {
            $granted = $this->preflight($origin)->headers->get('Access-Control-Allow-Origin');
            $this->assertNotSame($origin, $granted, "{$origin} must not be granted");
            $this->assertNotSame('*', $granted);
            $this->assertContains($granted, [null, 'https://mahmoudelsherief.com'], "{$origin} got {$granted}");
        }
    }

    public function test_local_development_origins_work_when_listed(): void
    {
        $this->setOrigins('http://localhost:5173,http://127.0.0.1:5173');

        $this->preflight('http://localhost:5173')->assertHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
        $this->preflight('http://localhost:5174')->assertHeaderMissing('Access-Control-Allow-Origin');
    }

    public function test_empty_value_allows_no_origin_and_never_credentials(): void
    {
        $this->setOrigins('');
        $this->assertSame([], config('cors.allowed_origins'));
        $this->assertSame([], config('cors.allowed_origins_patterns'));
        $this->assertFalse(config('cors.supports_credentials'));

        $this->preflight('https://mahmoudelsherief.com')->assertHeaderMissing('Access-Control-Allow-Origin');
    }
}
