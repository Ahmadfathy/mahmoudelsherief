{{--
    Shared layout for HTML error pages (non-API requests only: API requests keep their JSON errors).
    Self-contained on purpose: no Vite assets, no database, so it also renders in maintenance mode (503).
    Copy is kept in sync with frontend/src/pages/ErrorPage.tsx.
--}}
@php
    $homeUrl = collect(config('cors.allowed_origins', []))->first() ?: '/';
@endphp
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <title>@yield('title') | محمود الشريف</title>
    <style>
        :root {
            --bg: #F1EBE1; --fg: #2C3639; --muted: #6B655C; --accent: #C47137;
            --button-bg: #2C3639; --button-fg: #FFFFFF;
        }
        @media (prefers-color-scheme: dark) {
            :root {
                --bg: #1C1A17; --fg: #F1EBE1; --muted: #9A8F7F; --accent: #E39A68;
                --button-bg: #E8DFD0; --button-fg: #1C1A17;
            }
        }
        * { box-sizing: border-box; }
        body {
            margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
            padding: 4rem 1.25rem; background: var(--bg); color: var(--fg); text-align: center;
            font-family: "Alexandria", "Segoe UI", Tahoma, "Noto Sans Arabic", Arial, sans-serif;
        }
        main { max-width: 28rem; }
        .code { margin: 0; font-size: clamp(6rem, 20vw, 9rem); font-weight: 900; line-height: 1; color: var(--accent); }
        h1 { margin: 1rem 0 0; font-size: clamp(1.5rem, 5vw, 1.875rem); font-weight: 900; }
        p.message { margin: 0.75rem 0 0; color: var(--muted); line-height: 1.7; }
        a.home {
            display: inline-flex; align-items: center; justify-content: center; margin-top: 2rem; height: 3rem;
            padding: 0 2rem; border-radius: 9999px; background: var(--button-bg); color: var(--button-fg);
            font-weight: 700; text-decoration: none;
        }
        a.home:hover { opacity: 0.9; }
        a.home:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
    </style>
</head>
<body>
    <main>
        <p class="code" aria-hidden="true">@yield('code')</p>
        <h1>@yield('title')</h1>
        <p class="message">@yield('message')</p>
        <a class="home" href="{{ $homeUrl }}">العودة إلى الصفحة الرئيسية</a>
    </main>
</body>
</html>
