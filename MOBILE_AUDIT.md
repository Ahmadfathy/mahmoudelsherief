# Mobile Responsive Audit

Produced: 2026-12-19
Tool: headless Chrome 
- Driven over the DevTools protocol, the same approach as the punch-list crawler.
- Mobile emulation: touch on, an iPhone user agent, 1× screenshots.

Viewports tested:
- 375×667 (iPhone SE)
- 390×844 (iPhone 12/13/14)
- 360×800 (Galaxy S23 / common Android)
- 430×932 (iPhone Pro Max)
- 844×390 (iPhone 12 landscape)
- 768×1024 (iPad Mini)

States tested:
- **Logged-out visitor.**
- **Logged-in enrolled student**, for the dashboard, profile and course player.
- **Logged-in student without a subscription**, for the payment form and the success modal.
- **Admin.**

The audit itself was report-only.

**Update, Phase 1 fixes, 2026-12-19:** 14 of the 25 issues are fixed (marked ✅) and P9 is partly fixed. The only blocker is closed. After-screenshots: `mobile-audit-screenshots/phase1-after/`.

**Still open (Phase 2):** I5 (testimonials length), I6 (admin tables), I10 (drawer scroll hint), P3, P5, P6, P7, P8, P9 (inputs), P10, R2. The counts and the per-page table below are from the original audit.

**How the risky steps were tested:**
- The register request and the payment request were answered inside the browser, so the OTP step and the payment success modal were reached without writing anything to the database.
- The temporary login tokens were deleted afterwards.

## Summary

- **Total issues: 25**
- **Blockers (unusable): 1**
- **Important (bad UX): 11**
- **Polish: 11**
- **RTL-specific: 2** (listed separately below)

**What already works on every phone viewport:**
- **No page scrolls sideways.** The only exceptions are a 3–4px wiggle on 2 pages at 360 (P7).
- **Public form fields are all 16px**, so iOS won't zoom in when one is tapped.
- **The auth modal fits on all 4 phones.** Login, register and the OTP step all fit, and the submit button stays reachable when the screen height is reduced to simulate the keyboard.
- **The country dropdown** opens inside the screen on phones.
- **The password show/hide toggle** works.
- **The receipt upload** shows the file name, a preview and a remove button.
- **The payment success modal** shows its WhatsApp button without any scrolling.
- **The admin users page:** all 3 tabs work and none of them makes the page scroll sideways.
- **Floating buttons** (WhatsApp and scroll-to-top) never cover a button at the top or bottom of a page.
- **Arabic fonts load:** Zain for body text, Alexandria for headings.
- **No JavaScript errors** on any page.

**Testing limits:**
- **Keyboard:** the virtual keyboard is approximated by shrinking the viewport height (by 300px in portrait). Headless Chrome can't open a real keyboard.
- **iOS Safari:** its own behaviour (`100vh`, safe areas, how a fixed header acts while the keyboard is open) can't be reproduced in Chrome. Do a 10-minute pass on a real iPhone and a real Android phone before launch.
- **Broken images:** the course cover and lesson thumbnails show as broken images. Those files are missing from this machine (already in `LAUNCH_PUNCH_LIST.md`), so they're not counted here.

---

## 🔴 Blockers (page unusable on mobile)

### ✅ B1 — The home-page header doesn't fit between 768 and 1023px wide. Its subscribe button and theme toggle end up off-screen and can't be reached.
- **Fixed (Phase 1):** the hamburger menu now stays until 1024px, and the desktop nav is compact from 1024 to 1279 (it did not fit at 1024 as it was). Checked for guest, student and admin at 768, 844, 1023, 1024, 1100 and 1280.
- **Page:** `/`, logged out and logged in.
- **Viewport:** 768×1024 (iPad portrait) and 844×390 (phone in landscape).
- **Issue:**
  - **What happens:** the full desktop nav switches on at the `md` breakpoint (768px), but at that width it needs about 1,000px.
    - The nav labels wrap onto two lines ("من أنا", "محتوى الكورس", "تواصل معانا").
    - "الأكاديمية" is cut in half.
    - The header's **"اشترك الآن"** button sits 120px off-screen, and the theme toggle 163px.
  - **Why it can't be reached:** `body` has `overflow-x: hidden`, so the cut-off buttons can't be scrolled to.
  - **Why it's still a blocker:** the Hero and Pricing subscribe buttons further down still work, but under this audit's rules an unreachable call-to-action button is a blocker.
- **Selector:**
  - `header.fixed.top-0 nav.hidden.md:flex` (`frontend/components/layout/Header.tsx:128`)
  - `button.hidden.md:inline-flex` "اشترك الآن" (`Header.tsx:195`)
  - `button[aria-label="التبديل للوضع الداكن"]`
- **Fix direction:** keep the hamburger menu until `lg` (1024px), or make the desktop nav more compact.
- **Screenshots:**
  - `mobile-audit-screenshots/B1-header-overflow-768x1024.png`
  - `mobile-audit-screenshots/B1-header-overflow-844x390.png`

---

## 🟠 Important (bad UX, must fix for launch)

### ✅ I1 — An enrolled student who opens a course link directly is shown "subscribers only, log in" until their session loads
- **Fixed (Phase 1):** pages show a loading spinner until the session and the right version of the course are known. With 3s of added API latency the student never sees "log in".
- **Page:** `/academy/:slug` (enrolled student).
- **Viewport:** all.
- **Issue:**
  - **When it happens:** opening the course URL directly, for example from a bookmark, a WhatsApp link or a browser refresh.
  - **What the student sees:**
    - the logged-out lock card: "الكورس ده متاح للمشتركين بس. سجّل دخولك أو اطلب اشتراك جديد";
    - a login button, and a login icon in the header.
  - **How long it lasts:**
    - Locally it lasts **5–10 seconds** before the player appears.
    - With 3 seconds of added API latency (a typical slow mobile connection) it was **still showing at 15 seconds**.
  - **Not affected:** arriving at the course from the dashboard. The session is already restored by then.
  - **Why it matters:** a paying student on mobile data may think they lost access, or press "login" while already logged in.
- **Cause:** `courseLocked` (`frontend/src/pages/CourseDetail.tsx:292`) is calculated from `user` without waiting for the auth `loading` state.
- **Screenshot:** `mobile-audit-screenshots/I1-enrolled-student-sees-lock-375x667.png`

### ✅ I2 — A network error during session restore logs the student out
- **Fixed (Phase 1):** only a 401 ends the session. On other errors the session is kept, a "تعذر الاتصال" screen with a retry button appears, and the app reconnects on its own.
- **Page:** every page, for a logged-in student.
- **Viewport:** all (this is about the network, not the layout).
- **Issue:**
  - **The code:** `restoreSession` (`frontend/lib/auth-context.tsx:129-131`) deletes the stored token on **any** error, not only a 401.
  - **The test:** `/me` was failed as `InternetDisconnected`. The token was deleted, and `/dashboard` sent the student to the "ابدأ اشتراكك" register page.
  - **Why it matters:** on a flaky mobile connection (in a lift, the metro, poor signal) the student is logged out and has to log in again.
  - **Inconsistency:** the 25-second background check right below it already ignores network errors on purpose.
- **Screenshot:** `mobile-audit-screenshots/I2-offline-session-logout-375x667.png`

### ✅ I3 — On phones the course player is below the lesson list, and tapping a lesson doesn't bring the player into view
- **Fixed (Phase 1):** below 1024px, tapping a lesson scrolls to the player (enrolled and free-preview views). The list still comes first on the page.
- **Page:** `/academy/:slug` (enrolled).
- **Viewport:** 360, 375, 390, 430 and 844×390.
- **Issue:**
  - **Where the player is:** the units/lessons accordion comes first. The player starts at y≈616 on a 667px-tall screen, so only about 50px of it shows.
  - **What a tap does:** tapping another lesson changes the player content, but the page doesn't scroll (`scrollY` stays 0), so on a phone **nothing visible happens**.
  - This is the core paid experience.
- **Selector:** the player block (`aspect-video` container) below the units accordion in `CourseDetail.tsx`.
- **Screenshot:** `mobile-audit-screenshots/I3-player-below-lesson-list-375x667.png`

### ✅ I4 — Contact cards: cut off on phones, truncated in landscape and on tablet
- **Fixed (Phase 1):** cards fit at every width, stack until 1024px, and the email wraps before the "@" when needed.
- **Page:** `/` `#contact`.
- **Viewport:**
  - **Phones (clipped):** 375, 390, 360.
  - **844×390 and 768×1024 (truncated).**
- **Issue:**
  - **Phones:** each card is wider than the screen. At 375 it's 373px wide starting at x=−18; at 360 it starts at x=−33.
    - The card's left border and its "←" arrow are cut off.
    - At 360 the **first letter of the email** is cut off (it reads "ahmoudsherief6@…").
    - The cause is probably the long unbroken email inside a grid item with `min-width: auto`.
  - **Wider screens:** the cards sit 3 per row with only 86px for the text.
    - The phone number reads "…1012205238+" and the email "…@gmail.com".
- **Why it's not a blocker:** each card is a working `tel:`/`mailto:` link, so the user can still act on it.
- **Selector:** `#contact a.group.relative.block` (3 cards).
- **Screenshots:**
  - `mobile-audit-screenshots/I4-contact-cards-clipped-360x800.png`
  - `mobile-audit-screenshots/I4-R1-contact-clipped-phone-bidi-375x667.png`
  - `mobile-audit-screenshots/I4-contact-truncated-844x390.png`

### I5 — Testimonials take 8½ screens of scrolling on phones
- **Page:** `/` `#testimonials`.
- **Viewport:** 360, 375, 390, 430.
- **Issue:**
  - **Why so tall:** the 7 Instagram reel embeds are stacked at full height. At 375 the section is **5,757px tall**, about 8.6 screens.
  - **Effect on Pricing:** it only starts at 13,460px of a 17,722px page, after about 24 screens of scrolling.
  - **Data cost:** each embed loads Instagram's script and media, which is heavy on mobile data.
  - **Suggested fix:** show them in a horizontal carousel on mobile.
- **Selector:** `#testimonials` Instagram embed iframes.
- **Screenshot:** `mobile-audit-screenshots/I5-testimonials-instagram-embeds-375x667.png`

### I6 — The admin payments and users tables hide their status and action columns behind an unhinted sideways swipe
- **Page:** `/admin/payments` and `/admin/users`.
- **Viewport:** all six.
- **Issue:**
  - **The table:** it's about 1,050px wide inside a 333px box.
  - **What shows:** only the student and course columns. The amount is cut off, and the status and action columns (open receipt, approve, reject) are hidden behind a sideways swipe with no shadow or fade to hint at it.
  - **Why it matters:** if Mahmoud approves payments from his phone, this is his main daily task.
  - **What works:** the table starts at the right edge, which is correct for RTL.
- **Selector:** `div.overflow-x-auto.rounded-xl` (in `UsersListPanel` / `PaymentsPanel`).
- **Screenshot:** `mobile-audit-screenshots/I6-admin-payments-table-375x667.png`

### ✅ I7 — "Back" links are 20px tall
- **Fixed (Phase 1):** all back links are at least 40px tall (`tap-link` utility in `src/index.css`).
- **Page:** the payment pages, `/subscribe`, `/privacy`, `/terms`, `/forgot-password`, `/reset-password` and the course page.
- **Viewport:** all.
- **Issue:** the main way back on these pages is a text-only link.
  - "الرجوع": 66×20
  - "الرجوع للرئيسية": 121×20
  - "رجوع للأكاديمية": 126×20
  - "الرجوع لتسجيل الدخول": 20–40px tall
- **Selector:** `a.flex.items-center.gap-2` "الرجوع…" in each page's header.

### ✅ I8 — The academy header's brand text wraps onto 3 lines and is cut off at the top on small phones
- **Fixed (Phase 1):** fixed earlier, with the academy home button: phones show the short "الأكاديمية" brand.
- **Page:** `/academy`, `/academy/:slug`, `/dashboard`, `/profile`.
- **Viewport:** 360 and 375 (3 lines, cut off); 390 and 430 wrap onto 2 lines.
- **Issue:** "Mahmoud Sherief — الأكاديمية" needs 84px of height inside a 65px header, so "Mahmoud" is cut off at the top.
- **Selector:** `header.sticky.top-0 a.flex.items-center.gap-2` (`frontend/components/academy/AcademyHeader.tsx`).
- **Screenshot:** `mobile-audit-screenshots/I8-P4-academy-header-wrap-badges-375x667.png`

### ✅ I9 — The payment page's transfer instructions are 12px muted text
- **Fixed (Phase 1):** instructions, hints, labels and errors on the payment page are 14px.
- **Page:** `/payment?type=online`.
- **Viewport:** all.
- **Issue:** the money step's instructions are all `text-xs` (12px) in grey:
  - "رقم الحساب" and "اسم صاحب الحساب";
  - "نفس الرقم شغّال مع محفظة و إنستاباي";
  - the how-to steps ("• محفظة: افتح التطبيق ← تحويل ← رقم محفظة…");
  - "صورة أو ملف PDF".
- **Why it matters:** these are the instructions people follow to send the money.
- **Selector:** `p.text-xs…` and `li` in the payment-methods card (`frontend/src/pages/Payment.tsx`, `PaymentMethodsBlock`).
- **Screenshot:** `mobile-audit-screenshots/I9-payment-instructions-12px-375x667.png`

### I10 — On the smallest phone the menu drawer shows only 5 of its 10 links, with no hint to scroll
- **Page:** `/` (mobile menu).
- **Viewport:** 375×667.
- **Issue:**
  - **What's visible:** the link list scrolls inside a short area above the pinned "الأكاديمية / اشترك الآن" block. Only links 01–05 are visible.
  - **What's hidden:** آراء العملاء, كورس أوفلاين, الاشتراك, الأسئلة الشائعة and تواصل معانا need an inner scroll, with no fade or other hint.
  - **Larger phones:** at 390 and above, everything fits.
- **Selector:** `nav.flex-1.overflow-y-auto` (`Header.tsx:252`).
- **Screenshot:** `mobile-audit-screenshots/I10-R2-drawer-5-of-10-links-375x667.png`

### ✅ I11 — Modal close buttons and the password toggle are 32×32
- **Fixed (Phase 1):** 40×40. The agreed minimum for this project is 40px, not the 44px used in this audit.
- **Page:** the auth modal (all tabs), the payment success modal, `/subscribe`, `/profile`, `/admin/login`.
- **Viewport:** all.
- **Issue:**
  - **Close buttons:** both modals close with a 32×32 "×" in the top corner.
  - **Password toggle:** the show-password button is 32×32 and placed inside the input, crowded against the field.
- **Selector:**
  - `[role=dialog] button[aria-label="إغلاق"]`
  - `button.absolute.end-3.top-1/2` "إظهار كلمة السر" (`frontend/components/academy/PasswordInput.tsx`)
- **Screenshot:** `mobile-audit-screenshots/I11-auth-modal-close-32px-375x667.png`

---

## 🟡 Polish (nice to have)

- ✅ **P1 — 40×40 icon buttons and a 32px logo link.**
  - **Fixed (Phase 1):** icon buttons stay 40×40 (the agreed minimum) and the logo links are now 40px tall.
  - **Icon buttons:** the theme toggle, hamburger, account menu, home icon, the social icons in the footer and contact section, and the admin menu are all `w-10 h-10`, 4px short of 44.
  - **Logo link:** the "Mahmoud Sherief" link is 32px tall and sits next to "الرجوع".
  - **Where:** pages with a header. One shared sizing fix covers them all.
- ✅ **P2 — Footer links are 23px tall.**
  - **Fixed (Phase 1):** footer and legal links are 40px tall. Links inside a sentence are unchanged.
  - **Where:** the home footer's nav column (الرئيسية, من أنا, …), plus "سياسة الخصوصية" / "الشروط والأحكام" (20px) and the links inside `/privacy` and `/terms`.
  - **Effect:** they're stacked tightly.
- **P3 — The hero video controls are cramped.**
  - **Where:** `#hero` at 360–430.
  - **What's small:** the Plyr controls are 32×32, and the seek bar is only 70–98px wide on 360–375 phones.
  - **Screenshot:** `mobile-audit-screenshots/P3-hero-video-controls-375x667.png`
- ✅ **P4 — Tiny badges.**
  - **Fixed (Phase 1):** the badges are 14px. The lesson count and instructor name on the course card stay 12px.
  - **10px:** "درس مجاني" and "للمشتركين فقط" in the course lesson list.
  - **12px:** "29 درس" and "محمود الشريف" on the academy card.
- **P5 — Landscape modals.** At 844×390:
  - **Register and OTP modals** are taller than the screen (562px and 497px). They scroll inside the overlay, which works but feels cramped.
  - **Country list:** 256px tall, it opens below the fold (down to y=479).
  - **Success modal:** 414px tall in a 390px screen, so it's clipped 12px at the top and bottom and doesn't scroll. Its button stays visible.
  - **Screenshots:**
    - `mobile-audit-screenshots/P5-success-modal-landscape-844x390.png`
    - `mobile-audit-screenshots/P5-country-list-landscape-844x390.png`
- **P6 — The page behind a modal isn't scroll-locked.**
  - **Observation:** with the auth modal open, `body` doesn't get `overflow: hidden`, so a swipe outside the card may scroll the page behind it.
  - **Status:** observed in Chrome only; check on a real iPhone.
- **P7 — A 3–4px sideways wiggle.**
  - **Where:** `/admin/login` and `/profile` at 360 (page width 364).
  - **Cause:** the phone-number row's minimum width (country button plus input) pushes the form 1px past the edge.
- **P8 — Labels aren't linked to their inputs.**
  - **Register form:** the labels (الاسم / الإيميل / كلمة السر) have no `htmlFor`/`id` link, so tapping a label doesn't focus its field and screen readers miss it.
  - **`/admin/login`:** the password field has a placeholder but no label.
- **P9 — Admin details.**
  - **Partly fixed (Phase 1):** buttons are 40px and emails 14px. The 14px inputs that make iOS zoom are still open.
  - **14px inputs:** the users search and the GTM ID field make iOS zoom in when tapped.
  - **Small buttons:** the filter chips, "إيقاف الحساب" and "حذف" are 32–36px tall.
  - **Small text:** emails are 11.2px.
- **P10 — Payment step descriptions wrap narrowly.**
  - **Where:** `/payment` steps.
  - **Effect:** each step's description sits in a narrow column next to the "01" number and icon, at about 170px wide.
- ✅ **P11 — The receipt "remove" button is 36px tall.**
  - **Fixed (Phase 1):** 40px tall.
  - **Where:** "حذف الصورة" under the receipt preview.
  - **What works:** the upload area itself is large and clear.
  - **Screenshot:** `mobile-audit-screenshots/OK-receipt-upload-375x667.png`

---

## RTL-specific

- ✅ **R1 — The phone number displays as "201012205238+".**
  - **Fixed (Phase 1):** the phone and email use `dir="ltr"`; the numbers in `/privacy` and `/terms` are isolated too.
  - **Where:** `#contact` "اتصل بنا" card, all viewports. In landscape and on tablet it's also truncated ("…1012205238+").
  - **Cause:** the number is a left-to-right value inside right-to-left text, so the "+" moves to the wrong end.
  - **Fix:** wrap it in `dir="ltr"` (or `<bdi>`).
  - **Screenshot:** `mobile-audit-screenshots/I4-R1-contact-clipped-phone-bidi-375x667.png`
- **R2 — The site menu opens from the left; the admin menu opens from the right.**
  - **Site menu:** slides in from the **left** (`end-0` in RTL).
  - **Admin menu:** slides in from the **right**.
  - **What the brief expects:** the right side for RTL.
  - **Decision needed:** the site's hamburger button is at the top left, so the left side does match where the button is. Pick one convention and use it for both.
  - **Screenshot:** `mobile-audit-screenshots/I10-R2-drawer-5-of-10-links-375x667.png`

**Checked and correct:**
- "Back" arrows point → and forward buttons point ←.
- The OTP "رجوع" arrow is correct.
- The video player controls stay left-to-right, which is the norm.
- Phone fields are left-to-right with "+20" on the left.
- The sideways-scrolling admin tables start at the right edge.
- All other text reads right to left.

---

## By page

Number of distinct issues affecting each page at each viewport (🔴 = blocker). The last column lists the issue IDs.

| Page | 375×667 | 390×844 | 360×800 | 430×932 | 844×390 | 768×1024 | Issue IDs |
|---|---|---|---|---|---|---|---|
| home | 8 | 7 | 7 | 6 | 5 (1🔴) | 5 (1🔴) | B1, I4, I5, I10, P1, P2, P3, R1, R2 |
| payment-online | 6 | 6 | 6 | 6 | 6 | 5 | I7, I9, I11, P1, P5, P10, P11 |
| payment-offline | 2 | 2 | 2 | 2 | 2 | 2 | I7, P1 |
| subscribe | 4 | 4 | 4 | 4 | 4 | 4 | I7, I11, P1, P8 |
| auth modal | 3 | 3 | 3 | 3 | 4 | 3 | I11, P5, P6, P8 |
| forgot-password | 2 | 2 | 2 | 2 | 2 | 2 | I7, P1 |
| reset-password | 2 | 2 | 2 | 2 | 2 | 2 | I7, P1 |
| privacy | 3 | 3 | 3 | 3 | 3 | 3 | I7, P1, P2 |
| terms | 3 | 3 | 3 | 3 | 3 | 3 | I7, P1, P2 |
| academy | 3 | 2 | 3 | 2 | 2 | 2 | I8, P1, P4 |
| course | 6 | 5 | 6 | 5 | 5 | 4 | I1, I3, I7, I8, P1, P4 |
| dashboard | 2 | 1 | 2 | 1 | 1 | 1 | I8, P1 |
| profile | 3 | 2 | 4 | 2 | 2 | 2 | I8, I11, P1, P7 |
| any logged-in page (session) | 1 | 1 | 1 | 1 | 1 | 1 | I2 |
| 404 | 0 | 0 | 0 | 0 | 0 | 0 | — |
| admin-login | 2 | 2 | 3 | 2 | 2 | 2 | I11, P7, P8 |
| admin | 2 | 2 | 2 | 2 | 2 | 2 | P1, R2 |
| admin-users | 3 | 3 | 3 | 3 | 3 | 3 | I6, P1, P9 |
| admin-payments | 3 | 3 | 3 | 3 | 3 | 3 | I6, P1, P9 |
| admin-settings | 2 | 2 | 2 | 2 | 2 | 2 | P1, P9 |

---

## Patterns (fix once, not per component)

1. **Breakpoint for the desktop nav (B1).** `md` (768px) is too early for 9 nav items plus 3 controls. Moving the switch to `lg` fixes iPad portrait and every phone in landscape.
2. **Touch-target sizing (I7, I11, P1, P2, P11).** Most small targets come from three repeated patterns:
   - `w-10 h-10` icon buttons;
   - `h-8`/`h-9` buttons;
   - text links with no vertical padding.

   One shared rule fixes nearly all of them: icon buttons at 44px, and links with padding or `min-h-11`.
3. **`text-xs` used for content that matters (I9, P4).** It's fine for decorative labels, but not for instructions, prices or lesson status. Give the type scale a 14px floor for content.
4. **Pages ignore the auth `loading` state (I1, I2).** Pages decide "logged out" before the session restore has finished, and the restore treats a network failure as "logged out". One shared fix: wait for the session, and clear the token only on a 401.
5. **Long left-to-right values inside right-to-left grids (I4, R1).** Phone numbers and emails need `dir="ltr"`, plus `min-w-0`/`break-all` or a smaller font on narrow cards.
