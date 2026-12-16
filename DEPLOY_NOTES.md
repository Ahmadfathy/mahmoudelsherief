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
