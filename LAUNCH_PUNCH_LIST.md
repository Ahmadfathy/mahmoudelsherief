# Launch Punch List

Produced: 2026-12-17
Scope: Full frontend + backend audit before launch.

**How this was checked**
- **Browser crawl.** All 16 public routes and 10 admin routes were opened in headless Chrome. For each page it recorded console errors, failed requests, broken images, dead links, the page title and placeholder text.
- **Code review.** The code was read directly.
- **Database.** Content was checked in the **local** database, which may not match production (see Notes).
- **Audits.** `npm audit` and `composer audit` were run.

Nothing was fixed or committed in the audit round.

**Update, Phase 1 (security blockers), 2026-12-17:** 4 blockers plus the "uploaded videos are public" Important item are resolved below (marked ✅). They are not committed yet. The one-time deploy steps are in `DEPLOY_NOTES.md` → "Phase 1 — security fixes". Still open: email delivery, the unfinished course content, and the account-holder name.

**Update, Phase 2+3 (content + surprises), 2026-12-17:** the account-holder blocker, the 404 page, the offline placeholder, link previews, the meta description, hard-coded prices and the favicon are resolved below (marked ✅). They are not committed yet. Blockers still open: **email delivery** and **unfinished course content**.

Effort: **S** = under 1 hour · **M** = half a day · **L** = 1 day or more

---

## 🔴 Blockers (must fix before launch)

- [ ] **Registration and password reset can't work until real email delivery is set up.** _(S once SMTP details exist)_
  - **Where:** server `.env`, plus a queue worker (see Deployment prerequisites).
  - **Why it blocks:**
    - OTP emails are queued (`QUEUE_CONNECTION=database`), so nothing is sent unless `php artisan queue:work` is running.
    - `.env.example` now ships `MAIL_MAILER=smtp` and `EMAIL_OTP_ENABLED=true` (Phase 1), but the SMTP host and credentials are empty until a real account exists.
    - Production needs SMTP credentials, `EMAIL_OTP_ENABLED=true` and a supervised worker.
    - Without them, no new student can verify an account and nobody can reset a password.
  - **What's already safe:** the app refuses to boot outside local with OTP disabled (`AppServiceProvider`), so the fixed `00000` code can't leak.
- [x] ✅ **Resolved (Phase 1):** `.env.example` now has production-safe defaults with inline comments: `APP_ENV=production`, `APP_DEBUG=false`, `mysql`, `LOG_LEVEL=warning`, `smtp`, `EMAIL_OTP_ENABLED=true`, `APP_LOCALE=ar`, `CORS_ALLOWED_ORIGINS`. It holds no secrets, and the `ADMIN_*` vars (including `ADMIN_PASSWORD=ChangeMe123!`) were removed. `BUNNY_STREAM_TOKEN_KEY` is still empty by design: it's a secret. The comment says paid embeds are unsigned until it's set, but the app does **not** refuse to boot without it.
- ~~**Production `.env` values are undocumented, and `.env.example` is set up for development.** _(S)_~~
  - **Where:** `backend/.env.example`.
  - **What's wrong:** it uses `APP_ENV=local`, `APP_DEBUG=true`, `DB_CONNECTION=sqlite`, `LOG_LEVEL=debug`, `APP_URL=http://127.0.0.1:8000` and `MAIL_FROM_ADDRESS=hello@example.com`.
  - **Why it blocks:** copying it as-is to production would expose stack traces (`APP_DEBUG`), send mail from example.com, and point at the wrong database.
  - **Missing value:** `BUNNY_STREAM_TOKEN_KEY` must be set. Without it, signed URLs are skipped (`BunnyStreamService::signedEmbedUrl`): paid-video embed links are served unsigned, and they fail entirely if token auth is on in Bunny.
- [x] ✅ **Resolved (Phase 1):** origins now come only from `CORS_ALLOWED_ORIGINS` (comma-separated). The cleverbusiness entries, the `*.cleverbusiness.net` and `localhost:*` patterns and the `sanctum/csrf-cookie` path are gone, and `supports_credentials` is now `false` (the app uses Bearer tokens). Covered by `CorsTest`, and checked live: `localhost:5173` is granted; cleverbusiness, `localhost:5174` and `evil.com` are not.
- ~~**CORS doesn't list the production frontend, and it allows unrelated domains.** _(S)_~~
  - **Where:** `backend/config/cors.php`, `CORS_ALLOWED_ORIGINS`.
  - **Missing domain:** the frontend calls `https://back.mahmoudelsherief.com`, but no `mahmoudelsherief.com` origin appears in the config or in `.env.example`. Unless the server's `.env` sets it, every API call from the live site fails.
  - **Unrelated domains:** the config hard-codes `happytrip.cleverbusiness.net` and `academy.cleverbusiness.net`, a wildcard for any `*.cleverbusiness.net`, and any `http://localhost:*`, all with `supports_credentials: true`.
  - **Fix:** allow only the real site origin(s).
- [x] ✅ **Resolved (Phase 1):** `composer update` within the existing constraints (no major bumps) applied 51 package updates, including Laravel 12.69.3 → 12.77.0 and Symfony 7.4.20 → 7.4.27. `composer audit` now reports **0** advisories, and all tests pass.
- ~~**Backend dependencies have 12 high-severity security advisories (83 in all).**~~ _(S–M: `composer update` within `^12`, then run the tests)_
  - **Where:** `backend/composer.lock`; Laravel is on 12.69.3, and 12.77.0 is available.
  - **High-severity items include:**
    - multipart requests that make uploaded files point at any server file (`symfony/http-foundation`);
    - a denial of service from a crafted JSON body (`laravel/framework`);
    - YAML and MIME parsing denial of service.
  - **Why it blocks:** the app accepts uploads and JSON from the public internet.
- [x] ✅ **Resolved (Phase 1):** receipts are stored on the new `private_uploads` disk (`storage/app/private`, outside the web root). They're served only by `GET /admin/payments/{id}/receipt`, with private, no-store caching. No API response contains a file URL. The 3 local receipts were moved with `php artisan app:migrate-uploads-to-private`. Checked live: the old public URL returns 404, admin 200, no token 401, student 403. Covered by `PrivateUploadsTest`.
- ~~**Payment receipts can be downloaded by anyone who has the link, without logging in.** _(M)_~~
  - **Where:** `PaymentService::submit` stores receipts on the `public_uploads` disk, which is `backend/public/uploads/payment-receipts/`.
  - **Confirmed:** `GET /uploads/payment-receipts/<file>` returns **200** with no auth.
  - **Why it blocks:**
    - Receipts carry students' phone numbers, names and transfer details.
    - `API.md` says receipts are stored privately, which isn't true.
    - The admin download endpoint is already authorized; only the storage location is wrong.
  - **Fix:** move receipts to the private `local` disk and move the existing files.
  - **Same pattern:** uploaded course videos are also public (see Important).
- [ ] **Paying students will see unfinished course content.** _(Content work for Mahmoud; seen in the local DB, check production)_
  - **Where:** course "كورس التصوير بالموبايل", unit "المونتاح".
  - **What's wrong:**
    - Three published lessons are titled **"لسه هنسمى" / "لسه هنسمى 2" / "لسه هنسمى 3"** ("not named yet"), with no video.
    - "ازاى اعمل تصدير للفيديو النهائى" has no video either.
    - The unit title has a typo: **المونتاح** → المونتاج.
    - The course description is empty.
  - **Fix:** finish the lessons, or unpublish them before launch.
- [x] ✅ **Resolved (Phase 2+3):** the name is intentionally masked for privacy (محمود ش*** م*** ا*** ع***). The `TODO` comments in `frontend/lib/config.ts` are replaced by a comment saying so. Nothing visible changed.
- ~~**The account-holder name shown to payers still has a `TODO`.**~~ _(S, Mahmoud to confirm)_
  - **Where:** `frontend/lib/config.ts:23,27`.
  - **Why it blocks:** students check this name before sending money. If it doesn't match the Vodafone Cash or InstaPay account, they'll hesitate or contact support.

## 🟠 Important (should fix, but not strictly blocking)

- [x] ✅ **Resolved (Phase 2+3):** `frontend/src/pages/ErrorPage.tsx` (403/404/419/429/500/503, Arabic, RTL, `noindex`) is used for every unmatched route. The backend has matching Arabic views in `resources/views/errors/` for HTML requests; API requests keep their JSON errors.
- ~~**There is no 404 page.**~~ _(S)_
  - **Where:** `frontend/src/App.tsx`, which has no `path="*"` route.
  - **Impact:** `/foo/bar` renders a completely blank page, and the only trace is the console warning "No routes matched".
- [x] ✅ **Resolved (Phase 2+3):** the new `config.offlineWorkshopActive` flag (`false`) makes `/payment?type=offline` and the home `#offline` section show "لا يوجد ورشة حضورية مجدولة حالياً" with a WhatsApp-channel CTA. The workshop code and content are kept; set the flag to `true` to bring them back.
- ~~**The offline booking page shows placeholder workshop details.**~~ _(S)_
  - **Where:** `frontend/src/pages/Payment.tsx` (`CombinedSummaryCard`) and `lib/content.ts` (`offlineCourseContent.scheduled`).
  - **What's wrong:** `isScheduled` is `false`, so the home page correctly hides the booking. But `/payment?type=offline` still opens and shows the placeholder workshop: **"من 15 لـ 19 ديسمبر 2026"** (already past), "7 مقاعد متاحة" and 1,999 ج.م.
  - **Impact:** someone with an old link could pay for a workshop that doesn't exist.
- [x] ✅ **Resolved (Phase 2+3):** `frontend/index.html` now has an Arabic title, description, Open Graph, Twitter card and icons, plus an interim 1200×630 `og-image.jpg`. The per-route `<title>` and `rel=canonical` are still open: a single static canonical would mark every page as a copy of the home page.
- ~~**Link previews and page titles are missing.**~~ _(S–M)_
  - **Where:** `frontend/index.html`.
  - **What's missing:**
    - no `og:title`, `og:description`, `og:image` or `og:url`;
    - no Twitter card tags;
    - no `rel=canonical`;
    - one static `<title>` for every route, including the admin pages.
  - **Impact:** WhatsApp, Facebook and Instagram are the main marketing channels, and links shared there show no image or proper preview.
- [x] ✅ **Resolved (Phase 2+3):** replaced with the online-course description.
- ~~**The meta description doesn't match the product.**~~ _(S)_
  - **Where:** `frontend/index.html`.
  - **What's wrong:** it says "كورس **أوفلاين** متكامل… ١٥ ساعة، ٦ أقسام". The main product is the **online** course, which currently has 4 units.
  - **Impact:** this is the snippet Google shows.
- [x] ✅ **Resolved (Phase 1):** uploaded videos (`course-videos/`) and lesson files (`lesson-resources/`) are now stored on `private_uploads`. They stream only through `/lessons/{id}/video` and the resource download endpoint, which require an approved subscription; admins bypass the check. Seeking works (`Accept-Ranges: bytes`, 206 partial content). Thumbnails stay public. Checked live: direct URL 404, enrolled 200, non-enrolled 403, admin 200, no token 401.
  - **Bunny vs uploaded (local DB):** 25 lessons use Bunny and 3 use an uploaded file: lessons #3, #4 and #7. Those 3 files don't exist on this machine, so the migration command lists them as missing. Check whether they exist on production.
- ~~**Uploaded course videos and lesson files sit in the public web folder.** _(M)_~~
  - **Where:** `LessonService` stores to `public_uploads`: `course-videos/`, `lesson-resources/` and `lesson-thumbnails/`.
  - **Impact:**
    - The app streams them through authorized endpoints, but the raw files can also be fetched directly by URL. Anyone who gets a path can skip the paywall.
    - 3 lessons use uploaded videos; the other 25 are on Bunny.
    - `public/uploads/.htaccess` blocks scripts and directory listing, but only on Apache.
- [ ] **No rate limits outside the auth routes.** _(S)_
  - **Where:** `routes/api/student.php` and `routes/api.php`; there's no global API throttle.
  - **What's unlimited:**
    - `POST /discount-codes/validate`: a logged-in user can enumerate discount codes.
    - `POST /payments`: 5 MB receipt uploads with no limit, which can fill the disk.
    - The public endpoints `/courses`, `/settings/public`, `/testimonials` and `/lessons/{id}/preview-video`.
- [ ] **Rate limits may misfire behind a proxy or CDN.** _(S, depends on hosting)_
  - **Where:** `bootstrap/app.php`; there's no `trustProxies` configuration.
  - **Impact:** behind Cloudflare or a load balancer, every visitor shares the proxy's IP. The login, OTP and reset limits would then lock everyone out together.
- [ ] **The cleanup schedule only runs if cron is set up.** _(S)_
  - **Where:** `routes/console.php`.
  - **Impact:** without `schedule:run` every minute, unverified accounts, expired OTP codes and expired tokens are never cleaned up.
- [ ] **Uploads over 40 MB fail with the current PHP limits.** _(S, server config)_
  - **Where:** PHP has `upload_max_filesize`/`post_max_size` = 40M; nginx needs `client_max_body_size`.
  - **Impact:** the backend accepts lesson and testimonial videos up to 500 MB, so larger uploads fail with a confusing error.
- [x] ✅ **Resolved (Phase 2+3):** Pricing and `/payment` now show `price` / `discounted_price` from the API (`lib/course-price.ts`), and the hard-coded prices in `content.ts` are gone. The local course price is now 1998 (was 2000); production needs a one-time command (see `DEPLOY_NOTES.md`).
- ~~**Marketing prices are hard-coded and already differ from the database.**~~ _(S)_
  - **Where:** `frontend/lib/content.ts` shows original price **1998**; the database has **2000**. Discounted 999 matches.
  - **Impact:** the payment flow uses the database price, so any price change in the admin panel won't reach Hero, Pricing or Payment.
- [ ] **The privacy policy doesn't mention analytics or advertising tracking.** _(S, needed before tracking is switched on)_
  - **Where:** `frontend/src/pages/Privacy.tsx`.
  - **Impact:** GTM is now in place and Meta and TikTok pixels are planned. The policy only mentions cookies "لقياس أداء الموقع" and names no third-party trackers.
- [ ] **The frontend router has a high-severity advisory.** _(M: the fix needs a major upgrade)_
  - **Where:** `react-router-dom` 6.30.6. `npm audit` reports 1 high and 1 moderate (open redirect via a backslash in `<Link>`/`useNavigate`).
  - **Impact:** the app doesn't pass user-controlled paths to these functions, so risk is low. The fix is react-router 7.
- [ ] **The course cover image doesn't load.** _(S, check on production)_
  - **Where:** the cover is stored at `course-covers/...png` on the old `public` disk (`/storage/...`); new uploads go to `public_uploads`.
  - **What happened locally:** the file is missing and `/storage/...` returns 403, so `/academy` and the admin course page show a broken image.
  - **Fix:** confirm the file exists on the server and that `php artisan storage:link` was run, or re-upload the cover.
- [ ] **Creating the admin account with `db:seed` stops working after `config:cache`.** _(S)_
  - **Where:** `backend/database/seeders/DatabaseSeeder.php` reads `env('ADMIN_*')`.
  - **Impact:** after `php artisan config:cache`, `env()` returns null, so the seeder silently skips the admin. Use `php artisan app:create-admin` on production.
- [ ] **"تسجيل الدخول" after a password reset opens the register tab.** _(S)_
  - **Where:** `ForgotPassword.tsx:83` → `/subscribe`, whose default tab is `"register"`.
  - **Same issue:** a logged-out visit to `/dashboard` or `/profile` also lands on registration.
  - **Impact:** returning students land on the wrong form.

## 🟡 Polish (nice to have for a professional launch)

- [x] ✅ **Resolved (Phase 2+3):** `favicon.png` (192 px) and `apple-touch-icon.png` (180 px) use the header's camera mark.
- ~~**There's no favicon.**~~ _(S)_
  - **Where:** `index.html` doesn't link one, and `/favicon.ico` returns 404.
  - **Fix:** `public/logo.jpg` exists and could be used.
- [ ] **One console error appears on every page.** _(S)_
  - **What:** "Encountered a script tag while rendering React component".
  - **Cause:** `next-themes` 0.4 injects an inline `<script>`, which React 19 warns about.
  - **Fix:** upgrade `next-themes`, or replace it with a small theme hook.
- [ ] **The footer developer-credit link is malformed.** _(S)_
  - **Where:** `frontend/components/layout/Footer.tsx:136`, `https://wa.me/01155155788`.
  - **Why:** wa.me needs the international form without the leading 0 (`https://wa.me/201155155788`).
- [ ] **The backend root shows Laravel's default page.** _(S)_
  - **Where:** `backend/routes/web.php`, where `/` returns the `welcome` view.
  - **Impact:** `back.mahmoudelsherief.com/` shows the Laravel welcome page. Return a 404 or redirect to the site instead.
- [ ] **No `robots.txt` or `sitemap.xml` for the frontend.** _(S)_
  - **Where:** `frontend/public/`.
  - **Also:** `/admin/*` should be disallowed there.
- [ ] **A missing course shows a load error instead of "not found".** _(S)_
  - **Where:** `frontend/src/pages/AdminCourseEdit.tsx`. `/admin/courses/999999` shows "تعذر تحميل بيانات الكورس."
- [ ] **A course with no units shows no empty-state message.** _(S)_
  - **Where:** `frontend/components/admin/CourseEditor.tsx`.
- [ ] **The payment API accepts a submission without a receipt.** _(S)_
  - **Where:** `PaymentController::store`, where `receipt` is `nullable`.
  - **Impact:** the UI requires a receipt, but a direct API call can create a payment the admin can't verify.
- [ ] **Leftover and duplicate files in the repo.** _(S)_
  - **What:**
    - `frontend/.env.local~` (an editor backup) is committed;
    - `frontend/public/274051482_132891619233400_3875723245134266791_n.jpg` is a stray downloaded image;
    - `instapay.jpeg` and `instapay.webp` are duplicate copies of the same logo.
- [ ] **Some Laravel messages can appear in English.** _(S)_
  - **Where:** `APP_LOCALE=en`.
  - **Impact:** the frontend translates common validation messages, but untranslated ones fall through in English. Consider `ar` with Arabic language files.
- [ ] **The server timezone is UTC.** _(S)_
  - **Where:** `backend/config/app.php` has `'timezone' => 'UTC'`.
  - **Impact:** the daily OTP cap resets at 02:00 Cairo time, and any server-formatted dates are in UTC.
- [ ] **Instagram reels are still marked as placeholders.** _(S, Mahmoud to confirm)_
  - **Where:** `frontend/lib/content.ts:195`; 7 reel URLs.
  - **Action:** confirm they're the intended reels and remove the comment.

## 🟢 Post-launch (doesn't block, defer to v2)

- [ ] **Login tokens are in `localStorage` and there's no Content Security Policy.** Move to HttpOnly cookies or add a strict CSP. — `lib/api.ts`, server headers.
- [ ] **Student tokens never expire.** Admin tokens are capped at 12 hours. — `AuthService::login`.
- [ ] **The 48-hour refund guarantee has no workflow.** It's promised in Pricing and Terms, but payments only have verify and reject. Add a "refunded" status and revoke access when it's used. — `PaymentService`, admin Payments.
- [ ] **Remove unused stateful settings.** Bearer tokens don't need Sanctum's stateful domains. — `config/sanctum.php`. (The CORS `supports_credentials` half was done in Phase 1.)
- [ ] **Reordering is drag-and-drop only, with no keyboard option.** — `CourseEditor.tsx`.
- [ ] **No end-to-end tests run in CI.** The headless-Chrome scripts used in these audits could become CI tests.
- [ ] **Major dependency updates are pending.** `laravel/tinker` 3.x and others beyond the current constraints. The in-constraint updates were done in Phase 1. — `composer outdated`.
- [ ] **Guest checkout is still in the backlog.** — `backend/API.md`.

---

## Deployment prerequisites (full checklist)

`DEPLOY_NOTES.md` covers the settings/GTM release and the Phase 1 security fixes. The rest of this checklist still needs to be moved there.

### Environment variables (backend `.env` on the server)

| Variable | Example | Notes |
|---|---|---|
| `APP_ENV` | `production` | |
| `APP_DEBUG` | `false` | Never `true` on the live site: it exposes stack traces. |
| `APP_KEY` | `php artisan key:generate` | Once only. Changing it later logs everyone out and breaks encrypted queued jobs. |
| `APP_URL` | `https://back.mahmoudelsherief.com` | Used to build `/uploads` URLs. |
| `LOG_LEVEL` | `warning` | |
| `DB_CONNECTION` / `DB_HOST` / `DB_PORT` / `DB_DATABASE` / `DB_USERNAME` / `DB_PASSWORD` | `mysql` / … | `.env.example` now defaults to `mysql` (Phase 1). |
| `CORS_ALLOWED_ORIGINS` | `https://mahmoudelsherief.com,https://www.mahmoudelsherief.com` | Must list the real frontend origin(s). |
| `QUEUE_CONNECTION` | `database` | Needs a worker; see below. |
| `CACHE_STORE` / `SESSION_DRIVER` | `database` | |
| `MAIL_MAILER` / `MAIL_HOST` / `MAIL_PORT` / `MAIL_USERNAME` / `MAIL_PASSWORD` / `MAIL_SCHEME` | `smtp` / … | Real SMTP account. |
| `MAIL_FROM_ADDRESS` / `MAIL_FROM_NAME` | `no-reply@mahmoudelsherief.com` | Use a sender domain with SPF and DKIM set up. |
| `EMAIL_OTP_ENABLED` | `true` | The app refuses to boot outside local if this is `false`. |
| `EMAIL_OTP_EXPIRES_MINUTES` / `EMAIL_OTP_MAX_ATTEMPTS` | `10` / `5` | |
| `BUNNY_STREAM_LIBRARY_ID` | `832627` | |
| `BUNNY_STREAM_TOKEN_KEY` | (Bunny → Library → Security) | Secret. Keep it on the server only. |
| `BUNNY_STREAM_TOKEN_TTL` | `14400` | |
| `ADMIN_*` | — | Not needed if you use `php artisan app:create-admin`. |

Frontend build: `frontend/.env.production` must contain `VITE_API_URL=https://back.mahmoudelsherief.com/api/v1` (already set).

### Commands (in order)

```bash
composer install --no-dev --optimize-autoloader
php artisan key:generate            # first deploy only
php artisan migrate:status          # shows pending ("Pending") migrations before running them
php artisan migrate --force
php artisan db:seed --class=SiteSettingsSeeder --force   # safe to repeat
php artisan app:create-admin        # first deploy only (don't rely on db:seed after config:cache)
php artisan storage:link            # /storage → storage/app/public (old course covers)
php artisan app:migrate-uploads-to-private --dry-run && php artisan app:migrate-uploads-to-private   # once (Phase 1)
php artisan config:cache && php artisan route:cache && php artisan view:cache
php artisan queue:restart           # every deploy, so workers load the new code
# rollback / config change: php artisan optimize:clear
```

### Long-running processes

- **Queue worker.** Run it under supervisor or systemd and restart it automatically:
  `php artisan queue:work --tries=3 --backoff=30 --max-time=3600`
  OTP emails depend on it.
- **Scheduler.** Add a cron entry: `* * * * * cd /path/to/backend && php artisan schedule:run >> /dev/null 2>&1`
  - It runs these jobs:
    - `app:cleanup-unverified-accounts`, daily;
    - `app:cleanup-expired-otp-codes`, every 30 minutes;
    - `sanctum:prune-expired`, daily.

### Files and permissions

- **Writable by the web server user:** `storage/`, `bootstrap/cache/` and `public/uploads/`.
  - `public/uploads/` holds only public files: `lesson-thumbnails`, `course-covers` and `testimonials`.
  - `storage/app/private/` holds `payment-receipts`, `course-videos` and `lesson-resources` (Phase 1). Include it in backups.
- **Keep `public/uploads/.htaccess`.** It blocks script execution and directory listing. On nginx, add the equivalent `location` rule.
- **Raise upload limits.** PHP `upload_max_filesize` and `post_max_size` to at least 512M, and on nginx `client_max_body_size 512m`. Otherwise video uploads over 40 MB fail.
- **Frontend hosting.** Deploy `frontend/dist/`. `public/.htaccess` (the SPA fallback to `index.html`) is copied into the build. On nginx, use `try_files $uri /index.html`.

---

## Notes

### False positives from the code sweep (no action needed)

- `GTM-XXXXXXX` and `01XXXXXXXXX` are input placeholders and doc comments.
- `you@example.com` is the forgot-password input placeholder.
- The `localhost` / `127.0.0.1` matches are defaults in `config/*.php` that env values override. `lib/api.ts` falls back to `127.0.0.1` only when `VITE_API_URL` is unset, and the production build sets it.
- `'00000'` appears only in the dev path of `EmailOtpService`, which is guarded at boot.
- `Log::info("[dev OTP] …")` runs only when OTP is disabled locally.
- No `console.log`, `dd()`, `dump()` or `var_dump()` calls were found.
- No secrets in git history: the only `.env` ever committed is `frontend/.env`, which holds the public API URL.

### Security checks that came back clean

- **SQL:** the only raw SQL is `whereRaw('UPPER(code) = ?', [...])`, which is parameterized.
- **HTML:** there is no `dangerouslySetInnerHTML` anywhere.
- **Upload filenames:** files are stored under random hash names.
- **Upload validation:** every upload has MIME and size validation.
- **Auth routes:** all of them have their own rate limiter.

### Seen in the local data (check whether production differs)

- 4 orphaned course units belong to deleted courses (ids 5 and 6). They're invisible to users and only need cleanup.
- 1 user with a test-looking name or email.
- 4 admin tokens without an expiry date.
- 1 active discount code.

### Decisions needed from you or Mahmoud before fixing

1. **Is the local database a copy of production?** The content blocker (the "لسه هنسمى" lessons) and the missing cover image need checking against the live data.
2. ~~**Account-holder name** on the payment page (`config.ts`): which exact name should payers see?~~ Decided: keep the masked name.
3. ~~**Offline workshop:** remove `/payment?type=offline` while nothing is scheduled, or show a "no workshop scheduled" message?~~ Decided: show the message (done).
4. **Hosting setup:** Apache or nginx, and is it behind Cloudflare or another proxy? This decides `trustProxies`, the upload rules and the SPA fallback.
5. **Refund guarantee (48 hours):** handle refunds manually for now, or build a refund status before launch?
6. **Earlier open questions:**
   - Give the remaining admin tokens without an expiry date a 12-hour expiry?
   - Block Gmail aliases? My recommendation is no.
