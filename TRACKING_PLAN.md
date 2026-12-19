# Tracking Plan

This document is for whoever sets up analytics on the site: GA4, Meta Pixel, TikTok, or any other tool.

## How tracking works

- **GTM is the only tag in the code.** The site loads one Google Tag Manager container. All other tools (GA4, Meta Pixel, TikTok and so on) are added inside the GTM web UI, not in the code.
- **The site owner controls it from the admin panel.** The container ID and an on/off switch live in **Admin → الإعدادات** (`/admin/settings`). Changing them needs no code change and no re-deploy.
- **Nothing is pushed while tracking is off.** When the switch is off, no GTM script loads and no event goes into `window.dataLayer`.
- **When a change reaches visitors.** A visitor's browser keeps a copy of the settings, so GTM can load before the page renders. A change made in the admin panel therefore reaches a returning visitor on their next page load. A first-time visitor picks it up a few hundred milliseconds after the page opens.
- **What every event looks like.** Each event is one object pushed to `window.dataLayer` in the form `{ event: "<name>", ...params }`. In GTM, each one is caught with a **Custom Event** trigger whose event name matches exactly. Read the params with **Data Layer Variables** (for example `method` or `amount`).
- **First visits don't lose events.** Events fired before the site knows whether tracking is on are held in memory. They are pushed once the answer is "on", and dropped if it is "off".
- **Visitors without JavaScript are not tracked.** GTM's `<noscript>` iframe fallback is not used. It only works as static HTML, and the container ID is known only at runtime. Built with JavaScript, it would also send a duplicate hit for every visitor.

## Events

| # | Event | Fires when | Params | Emitted in | Business question |
|---|---|---|---|---|---|
| 1 | `view_pricing` | The pricing section (`#pricing`) is at least 50% visible. Once per page load. | none | `frontend/components/sections/Pricing.tsx` | How many visitors actually see the price? |
| 2 | `click_subscribe` | A subscribe CTA is clicked. | `location`: `"hero"` \| `"pricing"` \| `"header"` | `Hero.tsx` (online course CTA), `Pricing.tsx` (card CTA), `layout/Header.tsx` ("اشترك الآن", desktop and mobile menu) | Which CTA drives sign-ups? |
| 3 | `view_payment_page` | The payment page (`/payment`) opens. Fires once per variant: switching between online and offline counts again. | `variant`: `"online"` \| `"offline"` | `frontend/src/pages/Payment.tsx` | How many visitors reach checkout, and for which product? |
| 4 | `select_payment_method` | The visitor picks a payment method. Fires only when the method changes; clicking the same one again doesn't count. | `method`: `"vodafone_cash"` \| `"instapay"` | `Payment.tsx` (receipt upload form) | Which payment method do students prefer? |
| 5 | `submit_payment` ⭐ | The server accepted the payment receipt. Never fires on validation errors or failed uploads. | `method`, `amount` (number, EGP, after any coupon), `currency` (`"EGP"`), `has_coupon` (boolean) | `Payment.tsx` | How many checkouts convert, and how many use a discount code? |
| 6 | `register_account` | The registration email code (OTP) is verified, so the account is active. | none | `frontend/lib/auth-context.tsx` (`verifyRegistration`) | How many visitors create an account? |
| 7 | `login` | A login succeeds. | `role`: `"student"` \| `"admin"` | Students: `lib/auth-context.tsx` (`login`). Admin: `lib/admin-auth.ts` (`adminLogin`) | How many returning students log in? |
| 8 | `join_whatsapp_channel` | A WhatsApp channel button is clicked (it opens in a new tab). | `location`: `channel_section` \| `offline_section` \| `offline_payment` | `frontend/components/sections/WhatsAppChannel.tsx`, `frontend/components/sections/OfflineCourse.tsx`, `frontend/src/pages/Payment.tsx` | Does the channel CTA get used? Do visitors with no workshop to book follow the channel instead? |
| 9 | `view_offline_section` | The offline (in-person) course section (`#offline`) is at least 50% visible. Once per page load. | none | `frontend/components/sections/OfflineCourse.tsx` | How much interest is there in the in-person workshop? |
| 10 | `preview_free_lesson` | A free lesson is clicked in the lesson list of a course the visitor hasn't subscribed to. | `lesson_id` (string) | `frontend/src/pages/CourseDetail.tsx` | Do free previews lead to subscriptions? Which lessons sell the course? |

**A section taller than two screens can never be 50% visible.** For `view_pricing` and `view_offline_section`, the event then fires once the section fills half the screen.

### Example dataLayer payloads

```js
// 1
{ event: "view_pricing" }
// 2
{ event: "click_subscribe", location: "hero" }
// 3
{ event: "view_payment_page", variant: "online" }
// 4
{ event: "select_payment_method", method: "instapay" }
// 5
{ event: "submit_payment", method: "vodafone_cash", amount: 650, currency: "EGP", has_coupon: true }
// 6
{ event: "register_account" }
// 7
{ event: "login", role: "student" }
// 8
{ event: "join_whatsapp_channel", location: "channel_section" }
// 9
{ event: "view_offline_section" }
// 10
{ event: "preview_free_lesson", lesson_id: "42" }
```

GTM itself also pushes `{ "gtm.start": <timestamp>, event: "gtm.js" }` when it loads. Use GTM's built-in **Page View** or **History Change** triggers for page views. The site is a single-page app, so moving between pages doesn't reload it, and a History Change trigger is needed to count those moves.

## Important notes for reporting

- **`submit_payment` is not confirmed revenue.** It means a student uploaded a transfer receipt. The admin then verifies or rejects it by hand in the dashboard. Report this event as "payment submitted" or "lead". If you map it to GA4 `purchase`, label it as pending. Confirmed revenue lives in the admin dashboard (verified payments).
- **`amount` is the amount the student was asked to transfer.** It is the course price after any discount code they applied.
- **`register_account` fires when the email code is verified, not when the form is submitted.** That includes a student who registered earlier, left without entering the code, and verifies later from the login screen.
- **A student who registers is logged in automatically, and that doesn't fire `login`.** Only an explicit login fires it.
- **Admin activity is tracked too.** It includes `login` with `role: "admin"` and page views of `/admin/*`. To keep admin traffic out of reports, add a GTM trigger exception such as "Page Path does not start with /admin", or filter on that role.
- **No personal data is pushed.** Events carry no name, email, phone or payment reference.
- **Suggested GA4 names.** If GA4 recommended events are preferred, map these in GTM:

  | Site event | GA4 event |
  |---|---|
  | `register_account` | `sign_up` |
  | `login` | `login` |
  | `view_payment_page` | `begin_checkout` |
  | `select_payment_method` | `add_payment_info` |
  | `submit_payment` | `generate_lead` (or `purchase`, labeled pending) |

## Consent

The site has no cookie-consent banner. Before enabling tools that set advertising cookies (Meta Pixel, TikTok), check what the target audience's privacy rules require. GTM's **Consent Mode** settings can hold tags until consent is given, without any change to the site code.

## Adding a new event

1. Call `trackEvent("event_name", { ...params })` from `frontend/lib/analytics.ts` at the point where the action succeeds. For "section seen" events, use `useTrackOnView("event_name")` on the section's `ref`.
2. Use snake_case names, and keep params free of personal data.
3. Add a row to the table above.
