<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Route;
use RuntimeException;
use Tests\TestCase;

class ErrorPagesTest extends TestCase
{
    private const PAGES = [
        403 => ['غير مصرح لك', 'ليس لديك صلاحية للوصول إلى هذه الصفحة.'],
        404 => ['الصفحة غير موجودة', 'لم نتمكن من العثور على الصفحة التي تبحث عنها.'],
        419 => ['انتهت الجلسة', 'انتهت جلستك، سجّل الدخول مرة أخرى.'],
        429 => ['طلبات كثيرة', 'قمت بإرسال طلبات كثيرة في وقت قصير، حاول مرة أخرى بعد قليل.'],
        500 => ['حدث خطأ غير متوقع', 'حصل خطأ في الخادم، نعمل على إصلاحه، حاول مرة أخرى لاحقاً.'],
        503 => ['الخدمة غير متاحة', 'الموقع تحت الصيانة حالياً، سنعود قريباً.'],
    ];

    protected function setUp(): void
    {
        parent::setUp();
        config(['app.debug' => false, 'cors.allowed_origins' => ['https://mahmoudelsherief.com']]);
    }

    public function test_every_error_code_renders_an_arabic_rtl_page(): void
    {
        foreach ([403, 419, 503] as $code) {
            Route::get("/__test-error/{$code}", fn () => abort($code));
        }
        Route::get('/__test-error/500', fn () => throw new RuntimeException('secret internal detail'));
        Route::middleware('throttle:1,1')->get('/__test-error/429', fn () => 'ok');
        $this->get('/__test-error/429')->assertOk();

        foreach (self::PAGES as $code => [$title, $message]) {
            $url = $code === 404 ? '/this-page-does-not-exist' : "/__test-error/{$code}";
            $response = $this->get($url)->assertStatus($code);

            $response->assertSee('<html lang="ar" dir="rtl">', false)
                ->assertSee($title)
                ->assertSee($message)
                ->assertSee('العودة إلى الصفحة الرئيسية')
                ->assertSee('href="https://mahmoudelsherief.com"', false)
                ->assertDontSee('secret internal detail');
        }
    }

    public function test_api_requests_still_get_json_errors(): void
    {
        $this->getJson('/api/v1/this-does-not-exist')
            ->assertNotFound()
            ->assertHeader('Content-Type', 'application/json')
            ->assertDontSee('<html', false);

        $this->get('/api/v1/admin/payments', ['Accept' => 'application/json'])
            ->assertUnauthorized()
            ->assertJsonStructure(['message']);
    }

    public function test_home_link_falls_back_to_root_without_cors_origins(): void
    {
        config(['cors.allowed_origins' => []]);

        $this->get('/this-page-does-not-exist')->assertNotFound()->assertSee('href="/"', false);
    }
}
