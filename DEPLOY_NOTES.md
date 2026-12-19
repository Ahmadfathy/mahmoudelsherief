# Live deploy notes

Steps to run on the production server when this change ships. Add a new section for each change that needs manual steps.

## Settings page + Google Tag Manager

### Server (developer)

1. **Run the migration.** It creates the new `settings` table (migration `2026_12_16_000002_create_settings_table`) and touches no existing table:
   ```bash
   php artisan migrate --force
   ```
2. **Seed the default settings:**
   ```bash
   php artisan db:seed --class=SiteSettingsSeeder --force
   ```
   - It inserts `gtm_container_id = null` and `tracking_enabled = "false"`, both public.
   - It is safe to run again: it never overwrites a value already saved from the admin panel.
   - If the seeder doesn't run, the site still works with the same defaults (tracking off), and saving from the admin page creates the rows.

   To insert the rows by hand instead:
   ```sql
   INSERT INTO settings (`key`, `value`, is_public, created_at, updated_at) VALUES
     ('gtm_container_id', NULL, 1, NOW(), NOW()),
     ('tracking_enabled', 'false', 1, NOW(), NOW());
   ```
3. **Deploy the new frontend build** (`npm run build`).

### Mahmoud (no developer needed)

4. **Create a GTM container.** Go to https://tagmanager.google.com, create a **Web** container for the site's domain, and copy its ID. It looks like `GTM-XXXXXXX`.
5. **Turn tracking on.** Open `/admin/settings` (الإعدادات in the admin sidebar), paste the ID, switch on تفعيل التتبع, and press حفظ.
6. **Add your tools inside GTM.** Add GA4, Meta Pixel and any other tags in the GTM UI, using the events in `TRACKING_PLAN.md`. Press **Submit / Publish** in GTM.
7. **Check that it works.** Use GTM's **Preview** mode (Tag Assistant), open the site, and confirm that `gtm.js` loads and that events such as `click_subscribe` appear.

### Good to know

- **When a change reaches visitors.** New visitors get a change straight away. A visitor who already has the site open gets it on their next visit or page reload.
- **Turning tracking off** stops all events at once, and GTM stops loading from the next page load.
- **Clearing the GTM ID** stops loading GTM even if the switch is still on.

## Phase 1 — security fixes (private uploads, dependencies, `.env`, CORS)

### Server (developer)

1. **Install the updated dependencies.** `composer.lock` changed: Laravel 12.77.0 and patched Symfony, with 0 advisories.
   ```bash
   composer install --no-dev --optimize-autoloader
   composer audit          # expect: No security vulnerability advisories found
   ```
2. **Update the server `.env`.** Compare it with `backend/.env.example`, which now has production defaults and a comment on every value. Never copy secrets into the example file.
   - **`CORS_ALLOWED_ORIGINS` is now the only CORS source.** Nothing is hard-coded any more, so if it's empty or wrong, every API call from the site fails. Set it to the exact frontend origin(s), comma-separated, with no trailing slash and no wildcards:
     ```
     CORS_ALLOWED_ORIGINS=https://mahmoudelsherief.com,https://www.mahmoudelsherief.com
     ```
   - `APP_URL` is the **backend** URL (`https://back.mahmoudelsherief.com`).
   - `APP_DEBUG=false`, `APP_ENV=production`, `LOG_LEVEL=warning`.
   - SMTP: set `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD` and `MAIL_SCHEME` (`smtp` for port 587, `smtps` for 465). Laravel 12 doesn't read `MAIL_ENCRYPTION`.
   - `BUNNY_STREAM_TOKEN_KEY` must be set. If it's empty, paid Bunny embeds are served **unsigned**, and the app gives no warning.
   - `ADMIN_*` vars are no longer used. Create the admin with `php artisan app:create-admin`.
3. **Clear cached config**, so the new `private_uploads` disk and the CORS list load:
   ```bash
   php artisan config:cache && php artisan route:cache
   ```
4. **Move the private files out of the web root.** Run this once, after the new code is live:
   ```bash
   php artisan app:migrate-uploads-to-private --dry-run   # lists what would move, changes nothing
   php artisan app:migrate-uploads-to-private             # alias: app:migrate-receipts-to-private
   ```
   - **What moves:** `public/uploads/{payment-receipts,course-videos,lesson-resources}/` → `storage/app/private/` (same relative paths, so **no database change**).
   - **What stays public:** thumbnails, course covers and testimonials.
   - **How it copies:** each file is copied, its size is checked, and only then is the public copy deleted. A failed file stays where it was, and the command exits non-zero.
   - **Safe to re-run.** Files that are already private are skipped.
   - **Before it runs:** old files are still served from the public folder as a fallback, so nothing breaks between deploy and migration.
   - **At the end** it lists database rows whose file exists on neither disk. Locally that's payment #5, lessons #3, #4 and #7, and resources #7 and #11. Check the list on production and re-upload anything that's missing.
5. **Check it worked:**
   - `curl -I https://back.mahmoudelsherief.com/uploads/payment-receipts/<any receipt file>` → **404**.
   - Open a receipt from `/admin/payments` → it opens.
   - Play an uploaded-video lesson as an enrolled student → it plays and seeking works.
6. **Back up `storage/app/private/`.** It must be writable by the web server user, and it now holds receipts, uploaded videos and lesson files. Add it to backups.

### Good to know

- **Where new uploads go.** Receipts, uploaded lesson videos and lesson resource files are now saved straight to `storage/app/private`. They can only be reached through the authorized API endpoints.
- **Bunny lessons are unaffected.** Locally, 25 lessons use Bunny and 3 use uploaded files.

## Phase 2+3 — content + surprises (price, offline page, error pages, link previews)

### Server (developer)

1. **Set the production course price to 1998** (it was 2000 locally). The site now shows the price from the database, so this is the number visitors see crossed out:
   ```bash
   php artisan tinker --execute="App\Models\Course::where('slug','kors-altsoyr-balmobayl')->update(['price' => 1998]);"
   ```
   - The sale price stays `discounted_price = 999`, so the "خصم 50%" badge works out exactly.
   - Discount codes apply to the 999, as before.
   - Check the slug on production first: `php artisan tinker --execute="echo App\Models\Course::pluck('slug');"`. Mahmoud can also change both prices from the admin panel without a developer.
2. **CORS: on the production `.env` set**
   ```
   CORS_ALLOWED_ORIGINS=https://mahmoudelsherief.com,https://www.mahmoudelsherief.com
   ```
   **If this is empty, every API call from the live site fails.** The first origin is also the "back to home" link on the backend's error pages. Run `php artisan config:cache` after changing it.
3. **Deploy the new frontend build** (`npm run build`). It includes the new error page, the offline empty state, the meta tags and the images in `frontend/public/` (`og-image.jpg`, `favicon.png`, `apple-touch-icon.png`).
4. **Backend error pages** (`resources/views/errors/*.blade.php`) need nothing extra. They show only when `APP_DEBUG=false`; with debug on, Laravel shows its own debug page instead. Run `php artisan view:cache` as usual.

### Before launch (design)

5. **Replace the interim `frontend/public/og-image.jpg`.** The current one (1200×630) was generated from `logo.jpg` plus the site title. A designed image featuring Mahmoud and the course branding is recommended. Keep the same file name and size: `index.html` already points at `https://mahmoudelsherief.com/og-image.jpg`.

### Check it worked

- **Link preview:** paste `https://mahmoudelsherief.com` into the Facebook Sharing Debugger (https://developers.facebook.com/tools/debug/) and press **Scrape Again**. WhatsApp uses the same tags but caches previews for a while, so test with a link it hasn't seen (for example `https://mahmoudelsherief.com/?v=1`).
- **Not-found page:** `/this-page-does-not-exist` → the Arabic 404 page.
- **Offline workshop page:** `/payment?type=offline` → "لا يوجد ورشة حضورية مجدولة حالياً".

### Mahmoud (when a workshop is scheduled)

- **To turn the workshop booking back on:** a developer sets `offlineWorkshopActive: true` in `frontend/lib/config.ts`, fills in the real details in `offlineCourseContent.scheduled` (`frontend/lib/content.ts`), and redeploys the frontend.
