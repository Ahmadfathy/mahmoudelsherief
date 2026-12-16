<!doctype html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#f5f3f7;font-family:Arial,sans-serif;color:#211a27">
<div style="max-width:560px;margin:30px auto;background:#fff;border-radius:20px;padding:32px;text-align:center">
    <h1 style="margin:0 0 12px;color:#64309a">{{ config('app.name') }}</h1>
    <p style="font-size:18px;margin:0 0 8px">{{ $purpose === 'registration' ? 'استخدم الكود التالي لتفعيل حسابك' : 'استخدم الكود التالي لاستعادة كلمة المرور' }}</p>
    <div style="direction:ltr;letter-spacing:12px;font-size:38px;font-weight:bold;margin:28px 0;padding:18px;border-radius:14px;background:#f2eafa;color:#64309a">{{ $code }}</div>
    <p style="color:#6b6470">الكود صالح لمدة {{ $expiresMinutes }} دقائق. لا تشاركه مع أي شخص.</p>
    <p style="color:#9a929f;font-size:13px;margin-top:24px">لو أنت ما طلبتش الكود، تجاهل الرسالة.</p>
</div>
</body>
</html>
