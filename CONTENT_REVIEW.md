# Content & Copy Review

Produced: 2026-12-19
Scope: All public and admin pages, emails, error messages and metadata.

Report only: nothing on the site was changed.

**How it was done:** a parser extracted every Arabic string from the code, and the course text was read from the local database. Claims about behaviour (error messages, free lessons, phone numbers) were tested. The WhatsApp, Instagram and Telegram content itself wasn't reviewed.

## Summary
- Total items reviewed: about 1,250 strings (1,113 in the frontend, 134 lines in the backend, plus the email and metadata)
- Blockers (confusing or broken): **5**
- Important (consistency / clarity): **25**
- Polish (minor refinements): **15**

**Overall:** the home page copy is good. It's warm, clear and sounds like a person. The problems start where money and errors begin: payment, login and error messages.

**Keep as is:**
- The audience section («الكورس ده ليك لو…»)
- The refund wording «بدون أسئلة»
- The testimonials heading «نتايج حقيقية لطلاب حقيقيين»
- The email's warning against sharing the code
- The contact details, which match across the site (Mahmoud to confirm the Gmail address for the legal pages)

> The suggested texts are drafts for Mahmoud to approve. The legal points need a lawyer; this review isn't legal advice.

## Glossary — recommended canonical terms

The numbers show roughly how many strings use each form.

| Concept | Recommended | Also seen as | Notes |
|---|---|---|---|
| Person learning | **طالب** (23) | مشترك (24), عميل (17), مستخدم (5) | Use «مشترك» only for someone whose course is active. I12 |
| The product | **كورس** (117) | — | Already consistent: «دورة» is never used. |
| In-person event | **ورشة حضورية** | كورس أوفلاين, وورك شوب | I14 |
| Online delivery | **أونلاين** (1) | أون لاين (7) | I14 |
| Phone | **موبايل** (43) | هاتف (3), تليفون (2) | P11 |
| Part of the course | **وحدة** (23) | أقسام (6, home page) | Mahmoud may prefer «قسم». Pick one. |
| Single video | **درس** (55) | محاضرات (1, not currently shown) | |
| Password | **كلمة السر** (67) | كلمة المرور (3, plus the email) | I13 |
| Email | **البريد الإلكتروني** (29) | الإيميل (5) | Use the full form for field labels. |
| Log in | **تسجيل الدخول** | دخول, تسجيل دخول | Avoid «تسجيل» alone: it also means “register”. |
| Create an account | **إنشاء حساب** | اشتراك جديد, سجّل | I6 |
| Buy the course | **اشترك في الكورس** | اشترك الآن, طلب اشتراك | I6 |
| Follow the channel | **تابع القناة** | اشترك في القناة | I6 |
| Wallet payment | **فودافون كاش** | محفظة, Vodafone Cash | Depends on Mahmoud's answer. I10 |
| Payment proof | **إيصال** (22) | سكرين (5) | |
| WhatsApp | **واتساب** (15) | واتس اب (1) | I14 |
| Student area | **حسابي** | لوحة الطالب, لوحة حسابي | P15 |
| Try again | **جرّب تاني** | حاول مرة أخرى, مرة تانية, مرة ثانية | I16 |

## 🔴 Blockers

### B1 — English error messages reach students
- **Where:** Server responses shown by `frontend/lib/api.ts` (`errorMessage`, `translateValidationMessage`)
- **Current text:** `Server Error` · `The receipt field must be a file of type: jpg, jpeg, png, webp, pdf.` · `The receipt field must not be greater than 5120 kilobytes.` · `You do not have access to this course.` · `Request failed (500)`
- **Issue:** The frontend translates only a few English patterns, and these aren't among them. `APP_LOCALE=ar` in `.env.example` doesn't help: there are no Arabic language files, so Laravel falls back to English (tested). The receipt messages are the worst case, because the student has already sent the money.
- **Suggested:** Receipt type: «الملف لازم يكون صورة (JPG أو PNG أو WebP) أو PDF.»<br>Receipt size: «حجم الملف أكبر من 5 ميجا. جرّب تبعت سكرين شوت بدل الصورة الأصلية.»<br>Server error: «حصلت مشكلة عندنا. جرّب تاني بعد شوية، ولو اتكررت كلّمنا على واتساب.»<br>No access: «الكورس ده لسه مش مفعّل على حسابك.»

### B2 — A connection error tells students to check “the backend”
- **Where:** `frontend/lib/api.ts:169`, shown whenever the internet drops
- **Current text:** «تعذر الاتصال بالسيرفر. تأكد إن الباك شغال.»
- **Issue:** A developer note that students see. It means nothing to them and makes the site look broken.
- **Suggested:** «مفيش اتصال بالإنترنت. اتأكد من الشبكة وجرّب تاني.»

### B3 — Non-Egyptian numbers are offered, then rejected with a confusing message
- **Where:** Country list (18 countries) in `frontend/components/academy/PhoneInput.tsx`; rule and message in `backend/app/Support/AccountIdentity.php:50,61`
- **Current text:** A student picks السعودية, types a valid number, and gets: «رقم الموبايل غير صحيح. اكتب 10 أرقام بعد كود مصر +20.»
- **Issue:** The server accepts Egyptian numbers only (tested with a valid Saudi number), so nobody can register with a foreign number. The message blames the student for a correct number.
- **Suggested:** Decide first: accept other countries, or show Egypt only. If Egypt only, remove the list and write: «التسجيل متاح حاليًا بأرقام مصر بس.»

### B4 — The Terms describe a payment process the site doesn't use
- **Where:** `frontend/src/pages/Terms.tsx`, section 04, third item
- **Current text:** «بعد تحويل المبلغ، لازم تبعتلنا سكرين التحويل مع رقم التليفون المحوّل منه على الواتساب.»
- **Issue:** The payment page asks for the receipt to be uploaded on the site, and the WhatsApp message is optional. Someone who follows the Terms would have no payment on record.
- **Suggested:** «بعد تحويل المبلغ، ارفع صورة إيصال التحويل ورقم الموبايل المحوّل منه من صفحة الدفع على الموقع.»

### B5 — Unfinished lesson names are visible in the course
- **Where:** Database, unit 4, lessons 24, 26 and 27 (local database; check production)
- **Current text:** «لسه هنسمى» · «لسه هنسمى 2» · «لسه هنسمى 3»
- **Issue:** Visitors see these before paying. All three are published without a video, and so is lesson 39 («ازاى اعمل تصدير للفيديو النهائى»). Already listed in `LAUNCH_PUNCH_LIST.md`.
- **Suggested:** Mahmoud names them and adds the videos, or they're unpublished until ready.

## 🟠 Important

### I1 — The payment steps are in the wrong order, and one isn't a step
- **Where:** `frontend/src/pages/Payment.tsx:314-346,364`
- **Current text:** «3 خطوات بس وتبقى معانا»: 01 «ارفع إيصال التحويل» · 02 «لسه مش عندك حساب؟ اعمل حساب جديد» · 03 «محتاج مساعدة؟»
- **Issue:** The receipt can't be sent without an account, yet creating one is step 2. “Need help?” isn't a step. «لسه مش عندك حساب» also isn't natural Arabic.
- **Suggested:** «خطوتين بس وتبقى معانا»: 01 «اعمل حساب أو سجّل دخولك» (hidden when logged in) · 02 «حوّل المبلغ وارفع الإيصال». Help becomes a separate line: «محتاج مساعدة؟ كلّمنا على واتساب».

### I2 — The payment page doesn't reassure people before they transfer
- **Where:** `Payment.tsx`, account card and step 01
- **Current text:** «هو ده المبلغ المطلوب تحويله» and the masked account name, with no explanation
- **Issue:** The review time appears only after submitting, and the refund guarantee isn't mentioned. The masked name isn't explained, although it's the best proof that the account is right.
- **Suggested:** Under the account name: «هتلاقي نفس الاسم ظاهر في التطبيق قبل ما تأكد التحويل.» (Mahmoud to check that both apps show it.)<br>Under the amount: «بنراجع الإيصال ونفعّل الكورس خلال 24 ساعة. ولو المحتوى معجبكش، ليك ضمان استرجاع 48 ساعة.»

### I3 — Activation time is stated three different ways
- **Where:** `frontend/lib/content.ts:356` · `PaymentSuccessModal.tsx:9` · `Terms.tsx`, section 04
- **Current text:** «خلال ساعات» · «خلال 24 ساعة كحد أقصى» · «خلال 24 ساعة من استلام إيصال التحويل والتأكد منه»
- **Issue:** The Terms start counting only after the receipt is confirmed, which leaves the promise open-ended.
- **Suggested:** Everywhere: «خلال 24 ساعة من رفع الإيصال»

### I4 — The refund promise is unclear and can shrink
- **Where:** `content.ts:286,352` · `Terms.tsx`, section 05
- **Current text:** «خلال 48 ساعة من الشراء» / «من إتمام الدفع»
- **Issue:** Activation can take 24 hours, so a student could lose half the refund period before seeing a paid lesson. Nothing says how to ask for a refund.
- **Suggested:** «خلال 48 ساعة من تفعيل الكورس. ابعتلنا على واتساب برقم الموبايل المسجّل وهنرجّعلك المبلغ كامل.» (Mahmoud to approve the start point.)

### I5 — The FAQ promises more free lessons than there are
- **Where:** `content.ts:360`
- **Current text:** «في 2-3 دروس متاحة مجاناً»
- **Issue:** Only one lesson is marked free in the local database.
- **Suggested:** Mark more lessons as free, or write: «أيوة. فيه درس متاح مجانًا تقدر تشوفه قبل ما تقرر.»

### I6 — «اشترك» means four different things
- **Where:** Header, Hero, Pricing, `/subscribe` and the WhatsApp sections
- **Current text:** «اشترك الآن» → create an account · «اشتراك في الكورس الأون لاين» → payment page · «اشتراك جديد» (tab) → register · «اشترك في القناة» → WhatsApp
- **Issue:** One word covers an account, a purchase and following a channel. The Hero leads to payment while Pricing leads to registration. The FAQ then says «بدون أي اشتراكات», which contradicts the rest of the site.
- **Suggested:** Buying: «اشترك في الكورس» · Account: «إنشاء حساب» · WhatsApp: «تابع القناة»<br>FAQ: «بتدفع مرة واحدة بس، والكورس معاك مدى الحياة. مفيش رسوم شهرية.»

### I7 — The locked-course card's button doesn't do what it says
- **Where:** `frontend/src/pages/CourseDetail.tsx:736-753`
- **Current text:** «الكورس ده لسه معندكش صلاحية تدخله. لو دفعت الاشتراك، استنى موافقة الأدمن.» with the button «طلب اشتراك تاني»
- **Issue:** For a logged-in student, the button leads to a page that sends them straight to the dashboard. For guests, «سجّل طلب اشتراك» opens account creation. «الأدمن» is an internal word.
- **Suggested:** Logged in: «الكورس لسه مش مفعّل على حسابك. لو بعت الإيصال، بنراجعه خلال 24 ساعة.» + button «اشترك في الكورس», leading to the payment page<br>Guest: «الكورس ده للمشتركين. سجّل دخولك، أو اشترك دلوقتي.»

### I8 — A rejected payment gives no reason and no next step
- **Where:** `frontend/src/pages/StudentDashboard.tsx:73,85`
- **Current text:** «مرفوض» + «إعادة إرسال الطلب»
- **Issue:** The student has paid and sees only a red “rejected” label. The admin's note isn't shown on the dashboard.
- **Suggested:** Label: «محتاج مراجعة»<br>Text: «مقدرناش نأكد التحويل. راجع الإيصال وابعته تاني، أو كلّمنا على واتساب.» + the admin's note, if there is one<br>Button: «ارفع الإيصال تاني»

### I9 — The “logged out” dialog always blames another device
- **Where:** `frontend/lib/auth-context.tsx:379-389`
- **Current text:** «تم فتح الحساب من جهاز أو متصفح آخر، لذلك أُغلقت هذه الجلسة لحماية حسابك.»
- **Issue:** It appears whenever the session ends, whatever the reason, so it can read like a hacking warning. The one-device rule is real (a new login ends the old one), but neither the FAQ nor the Terms mention it.
- **Suggested:** «محتاج تسجّل دخولك تاني. حسابك بيفتح على جهاز واحد في نفس الوقت، فلو دخلت من جهاز تاني بنقفل الجلسة هنا.»<br>Also add the rule to the FAQ and the Terms.

### I10 — The same payment method has two names
- **Where:** `Payment.tsx:215,262,561` · `content.ts:356`
- **Current text:** «محفظة» in the account card, «فودافون كاش» in the form, `Vodafone Cash` in the FAQ
- **Issue:** Students can't tell whether these are the same thing, or whether other wallets (Orange, Etisalat, WE) work.
- **Suggested:** If Vodafone Cash only: «فودافون كاش» everywhere. If any wallet works: «محفظة موبايل (فودافون كاش أو غيرها)». Mahmoud to confirm.

### I11 — The payment confirmation message sounds machine-written
- **Where:** `frontend/components/payment/PaymentSuccessModal.tsx:33,49`, the WhatsApp message sent in the student's name
- **Current text:** «قمت بإرسال فورم الدفع للكورس للتو. … برجاء التأكيد والمراجعة، شكراً.»
- **Issue:** It's sent as if the student wrote it, but it's stiff, and «فورم الدفع للكورس للتو» is awkward.
- **Suggested:** «أنا لسه باعت إيصال الدفع بتاع الكورس من الموقع. … ياريت تراجعوه وتفعّلوا الكورس. شكرًا.»

### I12 — Students are called «عملاء» in some places
- **Where:** `content.ts:12` (menu), `Testimonials.tsx:57`, admin testimonials
- **Current text:** Menu: «آراء العملاء» · section: «آراء طلابي»
- **Issue:** A teacher has students, not customers. “My students” is also warmer and more convincing.
- **Suggested:** «آراء الطلاب» in the menu and admin; keep «آراء طلابي» on the page.

### I13 — Password has two names, sometimes on the same screen
- **Where:** `ForgotPassword.tsx:88` · `backend/app/Mail/OtpCodeMail.php:39` · `otp-code.blade.php` · `PasswordRecoveryController.php:45`
- **Current text:** «استعادة كلمة المرور» next to «كلمة السر الجديدة»
- **Issue:** «كلمة السر» is used almost everywhere; «كلمة المرور» appears only in the password reset screen, message and email.
- **Suggested:** «كلمة السر» everywhere.

### I14 — «أونلاين», «ورشة» and «واتساب» are written several ways
- **Where:** `content.ts`, `Hero.tsx`, `Pricing.tsx`, `Payment.tsx`
- **Current text:** «أون لاين» / «أونلاين» · «كورس أوفلاين» / «ورشة حضورية» / «وورك شوب» · «واتساب» / «واتس اب»
- **Issue:** It looks careless, and the in-person product has three names.
- **Suggested:** «أونلاين» · «ورشة حضورية» · «واتساب»

### I15 — The “no workshop” message has a grammar error and gives no reason to follow
- **Where:** `content.ts:318-320` (home section and `/payment?type=offline`)
- **Current text:** «لا يوجد ورشة حضورية مجدولة حالياً» / «تابعنا للإعلان عن المواعيد الجديدة»
- **Issue:** «ورشة» is feminine, so formal Arabic needs «لا توجد». The formal tone clashes with the section around it, and nothing says why the channel is worth following.
- **Suggested:** «مفيش ورشة حضورية متحددة دلوقتي» / «أول ما نحدد ميعاد هنعلنه على قناة الواتساب. تابعها عشان تلحق مكانك.» / button: «تابع قناة الواتساب»

### I16 — The tone jumps between Egyptian and formal Arabic
- **Where:** Error messages, the course page and the error pages
- **Current text:** «تعذر تحميل بيانات الكورس. حدّث الصفحة وحاول مرة أخرى.» beside «كمّل رقم الهاتف وصورة الإيصال» · «اختر طريقة الدفع» and «اختار طريقة الدفع» on the same page
- **Issue:** The site speaks like Mahmoud until something goes wrong, then it sounds like an official form. Even “try again” comes in three versions: «مرة أخرى», «مرة تانية», «مرة ثانية».
- **Suggested:** Light Egyptian for everything a student sees. Standard forms: «مقدرناش نحمّل …» instead of «تعذر …», and «جرّب تاني».

### I17 — The code email doesn't look or sound like the site
- **Where:** `backend/resources/views/emails/otp-code.blade.php`, `OtpCodeMail.php:39`
- **Current text:** Subjects: «كود تفعيل حسابك», «كود استعادة كلمة المرور». Purple design, no signature.
- **Issue:** The subject doesn't say who it's from, the colours aren't the site's, and the body mixes «لا تشاركه» with «ما طلبتش». The warning against sharing the code is good.
- **Suggested:** Subject: «كود تفعيل حسابك في أكاديمية محمود الشريف»<br>Body: «أهلًا بيك! ده كود تفعيل حسابك: … الكود شغال لمدة 10 دقايق. متبعتوش لحد، حتى لو قال إنه من فريقنا.»<br>Footer: «لو مش إنت اللي طلبت الكود، تجاهل الرسالة.» + «محمود الشريف — أكاديمية التصوير بالموبايل»<br>Use the site's cream and terracotta.

### I18 — The privacy policy doesn't match what the site does
- **Where:** `frontend/src/pages/Privacy.tsx`, sections 02, 04 and 07
- **Current text:** «بنستخدم الكوكيز للحفاظ على جلسة تسجيل الدخول بتاعتك»
- **Issue:** The text is real, not placeholder, and covers Egypt, the payment receipt and deletion requests. But:<br>• the login is kept in the browser's local storage, not in a cookie;<br>• Google Tag Manager and the planned Google, Meta and TikTok tools aren't named;<br>• it says nothing about how long data and receipts are kept, or about email codes;<br>• the payment data list leaves out the transaction number.
- **Suggested:** Draft for tracking: «لو فعّلنا أدوات قياس زي Google Analytics أو Meta Pixel أو TikTok Pixel، بتجمع بيانات عن زيارتك للموقع عشان نقيس الإعلانات ونحسّنها.»<br>Ask a lawyer to review the page against Egypt's data protection law (Law 151 of 2020).

### I19 — The Terms leave gaps and contradict themselves
- **Where:** `Terms.tsx`, sections 02, 03 and 05
- **Current text:** «لازم تكون عمرك 18 سنة أو أكتر لإنشاء حساب. القاصرين لازم يكون عندهم موافقة ولي الأمر.»
- **Issue:** The text is real and names Egyptian law and courts. But:<br>• it requires 18+ and then allows minors («لازم تكون عمرك» is also ungrammatical);<br>• it doesn't mention the one-device rule, discount codes, or the Telegram and Zoom extras;<br>• it gives only a brand name, not the legal seller.
- **Suggested:** «لو عمرك أقل من 18 سنة، لازم ولي أمرك يوافق قبل ما تعمل حساب.»<br>Ask a lawyer whether the 48-hour refund and the “no refund” penalty fit the Consumer Protection Law (Law 181 of 2018).

### I20 — The brand name has several spellings
- **Where:** `config.ts`, `.env.example`, `index.html`, home header on phones
- **Current text:** `Mahmoud Sherief` · `Mahmoud ElSherief` · «محمود الشريف» · `MS`
- **Issue:** The domain is `mahmoudelsherief.com` and emails say “ElSherief”, but the site logo and legal pages say “Sherief”. One spelling matters for trust and for search.
- **Suggested:** Arabic: «محمود الشريف» · English: `Mahmoud ElSherief` · Product: «أكاديمية محمود الشريف». Mahmoud to confirm.

### I21 — The search title doesn't say it's a course
- **Where:** `frontend/index.html`
- **Current text:** Title (41 characters): «محمود الشريف — أكاديمية التصوير بالموبايل»<br>Description (126): «تعلّم أساسيات التصوير الفوتوغرافي والفيديو باستخدام هاتفك المحمول …»
- **Issue:** The lengths are fine, but the word «كورس» appears in neither, and the description says «هاتفك المحمول» where the site says «موبايل». Nothing invites a click, such as the guarantee or the free lesson. Nearly every page also shares the same title.
- **Suggested:** Title (63): «كورس التصوير بالموبايل أونلاين من الصفر للاحتراف | محمود الشريف»<br>Description (147): «اتعلّم التصوير والفيديو والمونتاج بموبايلك من الصفر مع محمود الشريف. 26 درس بالعربي المصري، وصول مدى الحياة، وضمان استرجاع 48 ساعة. جرّب درس مجاني.»<br>Share text (95): «اتعلّم تصوّر وتمنتج فيديوهات احترافية بموبايلك من الصفر. وصول مدى الحياة وضمان استرجاع 48 ساعة.»

### I22 — Course and unit names have spelling mistakes
- **Where:** Database, editable from the admin panel. The home page has correct versions in `content.ts`.
- **Current text:** «المونتاح» · «افضل اعدادات الكامير ( الليفل )» · «ازاى تعمل اضافة ل صورة» · «اتقان الاضاءة» · «التصوير الحركى»
- **Issue:** These sit inside the product people pay for. «المونتاح» and «الكامير» are plain typos; the others miss hamzas or use ى for ي. The course description and instructor bio are also empty.
- **Suggested:** Copy the home page names, for example «المونتاج», «أفضل إعدادات الكاميرا (الليفل)», «إزاي تعمل إضافة لصورة / فيديو / لوجو», «إتقان الإضاءة».

### I23 — The pricing card leaves out the lessons and doesn't explain the extras
- **Where:** `content.ts:231-256`, `Pricing.tsx`
- **Current text:** «تحديثات مستمرة · وصول مدى الحياة · مجتمع تليجرام خاص · زوم ميتينج خاص · قناة واتس اب للتحديثات»
- **Issue:** The list never mentions the lessons, which are the main thing people buy. The Telegram group and Zoom session are promised, but no page says how or when a student gets them.
- **Suggested:** First line: «26 درس عملي من الصفر لحد المونتاج» (confirm the count once unit 4 is final)<br>Zoom: «لقاء زووم مباشر (مرة واحدة) مع مجموعتك»<br>After activation, tell the student how to join both.

### I24 — The FAQ misses some common objections
- **Where:** `content.ts`, `faqContent`
- **Current text:** 8 questions
- **Issue:** Price, level and refunds are covered well. Missing: how long the course is, how many devices can be used, who answers questions, whether there's a certificate, and which editing app is taught.
- **Suggested:** Add those five. For example: «أقدر أفتح الكورس على كام جهاز؟» — «من أي جهاز، بس جهاز واحد في نفس الوقت.» Mahmoud supplies the other facts.

### I25 — Two discount-code errors explain the system, not the problem
- **Where:** `backend/app/Services/DiscountCodeService.php:33,53`
- **Current text:** «قيمة الخصم يجب أن تترك مبلغًا نهائيًا لا يقل عن جنيه واحد.» · «سعر الكورس أقل من الحد الأدنى لاستخدام الكود.»
- **Issue:** These are rules for whoever created the code. The student can't act on them.
- **Suggested:** «الكود ده مينفعش مع الكورس ده.»

## 🟡 Polish

### P1 — Typo in a testimonials heading
- **Where:** `content.ts:193`
- **Current text:** «أراء بعض الطلاب على إنستجرام»
- **Issue:** Spelling.
- **Suggested:** «آراء بعض الطلاب على إنستجرام»

### P2 — About headline
- **Where:** `content.ts:27-31`
- **Current text:** «مصور بشغف وحب التعليم»
- **Issue:** The two halves don't join grammatically.
- **Suggested:** «مصور شغوف وبيحب التعليم»

### P3 — Small spelling slips
- **Where:** `content.ts:262,85`
- **Current text:** «أول باول» · «الاستديو»
- **Issue:** Spelling. The offline section already writes «استوديو».
- **Suggested:** «أول بأول» · «الاستوديو»

### P4 — WhatsApp feature line
- **Where:** `content.ts:255`
- **Current text:** «كل جديد عن تحديثات الكورس ومواعيد الراوند وورك شوب.»
- **Issue:** «الراوند» is unclear, and «وورك شوب» is missing «ال».
- **Suggested:** «كل جديد عن الكورس ومواعيد الورش الحضورية.»

### P5 — Lifetime access is said twice
- **Where:** `content.ts:240`
- **Current text:** «استمتع بالكورس مدى الحياة وبشكل دائم دون أي قيود.»
- **Issue:** Repetition, in a formal tone.
- **Suggested:** «ادفع مرة واحدة، واتفرج في أي وقت ومن غير حد زمني.»

### P6 — Lesson and unit counts use the wrong plural
- **Where:** `Accordion.tsx:101`, `CourseCard.tsx:70`, `CourseEditor.tsx:151`
- **Current text:** «14 دروس» · «4 وحدة»
- **Issue:** Arabic uses the plural for 3–10 and the singular from 11 up.
- **Suggested:** «5 دروس» · «14 درس» · «4 وحدات»

### P7 — Arabic and English digits are mixed
- **Where:** `course-price.ts`, `StudentDashboard.tsx:78`, `content.ts:371`
- **Current text:** «999 ج.م» on Pricing, «٩٩٩ ج.م» on the dashboard, «٤ أقسام», «© ٢٠٢٥»
- **Issue:** The same price appears in two kinds of digits.
- **Suggested:** English digits everywhere, as in phone numbers and transfers.

### P8 — Old copyright year
- **Where:** `content.ts:371`
- **Current text:** «© ٢٠٢٥ Mahmoud Sherief. جميع الحقوق محفوظة.»
- **Issue:** It's 2026.
- **Suggested:** «© 2026 محمود الشريف. جميع الحقوق محفوظة.»

### P9 — Three lesson titles on the home page
- **Where:** `content.ts:104,105,109`
- **Current text:** «key frame» · «شغل البشرة وإضاءات الفيديو وألوانه» · «إزاي أعمل تصدير للفيديو النهائي»
- **Issue:** An English title, unclear wording, and «أعمل» where the others say «تعمل».
- **Suggested:** «الكي فريم (Key Frame)» · «تظبيط البشرة والإضاءة والألوان» · «إزاي تصدّر الفيديو النهائي»

### P10 — Hero second button
- **Where:** `Hero.tsx:131`
- **Current text:** «بتحب الكورس حضوري؟»
- **Issue:** It's a question, so it isn't clear what the button does.
- **Suggested:** «شوف الورش الحضورية»

### P11 — Sender phone label
- **Where:** `Payment.tsx:514,616`
- **Current text:** «رقم الهاتف المحوّل منه»
- **Issue:** The rest of the site says «موبايل».
- **Suggested:** «رقم الموبايل اللي حوّلت منه»

### P12 — Back link with the wrong arrow
- **Where:** `Subscribe.tsx:24` (`/academy/subscribe`)
- **Current text:** «← رجوع»
- **Issue:** Every other “back” link on the site points right.
- **Suggested:** The same right-pointing icon as the other pages.

### P13 — Error pages
- **Where:** `ErrorPage.tsx`, `backend/resources/views/errors/*`
- **Current text:** 429: «قمت بإرسال طلبات كثيرة …» · 500: title «حدث خطأ», text «حصل خطأ في الخادم»
- **Issue:** They're calm and clear. But 429 blames the visitor, and no page offers a way to get help.
- **Suggested:** 429: «فيه ضغط على الموقع. استنى دقيقة وجرّب تاني.»<br>500: «حصلت مشكلة عندنا وبنصلّحها. جرّب بعد شوية.» + a WhatsApp link

### P14 — Admin labels that could be clearer
- **Where:** `SubscriptionRequestsPanel.tsx:83,119`, `TestimonialsPanel.tsx:142`, `UsersListPanel.tsx:90`
- **Current text:** «تأكيد» · «اختيار» · «بدون الحاجة إلى OTP» · «لا يوجد طلبات»
- **Issue:** Two vague buttons, a technical term and a grammar slip.
- **Suggested:** «تفعيل الاشتراك» · «اختيار ملف» · «من غير كود تفعيل» · «لا توجد طلبات»

### P15 — The student area has three names
- **Where:** `Payment.tsx:799`, `SubscriptionEntry.tsx:192`, `StudentDashboard.tsx:54`
- **Current text:** «لوحة الطالب» · «لوحة حسابي» · «حسابي»
- **Issue:** One page, three names.
- **Suggested:** «حسابي» everywhere.

## Button labels

| Label | Where | Clear? | Suggested |
|---|---|---|---|
| اشترك الآن | Header, Pricing | ⚠️ Leads to registration, not payment | «اشترك في الكورس» |
| اشتراك في الكورس الأون لاين | Hero | ⚠️ A noun, not an action | «اشترك في الكورس» |
| بتحب الكورس حضوري؟ | Hero | ⚠️ A question | «شوف الورش الحضورية» |
| اكتشف الكورس | Hero | ✅ | — |
| معاينة الدروس المجانية | Course content | ✅ | «شوف الدرس المجاني» if there's only one |
| اشترك في القناة / اشترك في قناة الواتساب للتنبيهات | WhatsApp sections | ⚠️ «اشترك» again | «تابع القناة على واتساب» |
| اضغط للتواصل | Contact cards | ⚠️ Same label on all three | «اتصل» · «ابعت رسالة» · «ابعت إيميل» |
| نسخ الرقم | Payment | ✅ | — |
| افتح إنستاباي بضغطة واحدة | Payment | ✅ | — |
| تطبيق | Payment, discount code | ⚠️ Can also be read as “app” | «تفعيل الكود» |
| إرسال الإيصال للمراجعة | Payment | ✅ | — |
| سجّل الدخول لإرسال الإيصال | Payment | ✅ | — |
| راسلنا على واتساب / ابعت رسالة على واتساب | Payment, success modal | ✅ | — |
| إنشاء الحساب | Register | ✅ | — |
| تأكيد وإنشاء الحساب | Code step | ⚠️ The account already exists by then | «تفعيل الحساب» |
| دخول | Login modal, admin login | ⚠️ | «تسجيل الدخول» |
| تسجيل الدخول والمتابعة | `/subscribe` | ✅ | — |
| إرسال كود الاستعادة / إعادة إرسال الكود | Password reset | ✅ | — |
| طلب اشتراك تاني / سجّل طلب اشتراك | Locked course | ❌ Doesn't do what it says | See I7 |
| اشترك في الكورس / دخول الكورس | Dashboard | ✅ | — |
| إعادة إرسال الطلب | Dashboard, rejected payment | ⚠️ | «ارفع الإيصال تاني» |
| الدرس التالي | Course player | ✅ | — |
| حاول مرة تانية | Connection error | ✅ | «جرّب تاني», to match the glossary |
| حفظ التعديلات / تغيير كلمة السر | Profile | ✅ | — |
| حفظ | Admin settings | ⚠️ | «حفظ الإعدادات» |
| تأكيد / رفض | Admin requests | ⚠️ | «تفعيل الاشتراك» / «رفض الطلب» |
| اختيار | Admin testimonials | ⚠️ | «اختيار ملف» |
| حفظ كمسودة, إضافة درس, حفظ الدرس, إضافة الكود, رفع ونشر الرأي | Admin | ✅ | — |

## Error messages

The code has 143 different Arabic error messages, students' and admin's together. English ones that leak through are in B1.

- **ok** (95): clear as it is.
- **tone** (44): understandable but formal. For messages students see, reword as in I16.
- **An issue number**: covered above.

<details><summary>Full list</summary>

| Message | Source | Verdict |
|---|---|---|
| تعذر تحميل بيانات لوحة التحكم. | Admin.tsx | tone |
| تعذر تحميل بيانات الكورس. | AdminCourseEdit.tsx | tone |
| الكورس مش موجود. | AdminCourseEdit.tsx | ok |
| رقم الموبايل غير صحيح. تأكد من كود الدولة وعدد الأرقام. | AdminLogin.tsx, SubscriptionEntry.tsx, AuthModal.tsx +1 | ok |
| بيانات الدخول غير صحيحة. | AdminLogin.tsx | ok |
| انتهت جلسة الدخول. سجّل الدخول من جديد. | AdminLogin.tsx | ok |
| تعذر تحميل بيانات الحساب. | AdminProfile.tsx | tone |
| رابط الكورس غير موجود أو تم تغييره. ارجع إلى قائمة الكورسات واختر الكورس من جديد. | CourseDetail.tsx | ok |
| تعذر تحميل الكورس. | CourseDetail.tsx | tone |
| الكورس غير موجود | CourseDetail.tsx | ok |
| رابط الكورس غير صحيح أو تم تغييره. | CourseDetail.tsx | ok |
| تعذر تحميل الملف. | CourseDetail.tsx, api.ts | tone |
| الصفحة غير موجودة | ErrorPage.tsx | ok |
| انتهت الجلسة | ErrorPage.tsx | ok |
| حصل خطأ في الخادم، نعمل على إصلاحه، حاول مرة أخرى لاحقاً. | ErrorPage.tsx | tone |
| الخدمة غير متاحة | ErrorPage.tsx | ok |
| من فضلك اكتب بريدًا إلكترونيًا صحيحًا. | ForgotPassword.tsx, SubscriptionEntry.tsx, RegisterForm.tsx +3 | ok |
| تعذر إرسال الكود. | ForgotPassword.tsx | tone |
| اكتب كود التحقق المكوّن من 5 أرقام. | ForgotPassword.tsx, RegistrationOtpForm.tsx | ok |
| كلمة السر يجب ألا تقل عن 8 حروف أو أرقام. | ForgotPassword.tsx, SubscriptionEntry.tsx, RegisterForm.tsx +2 | tone |
| تأكيد كلمة السر غير مطابق. | ForgotPassword.tsx, UsersListPanel.tsx, api.ts +2 | ok |
| تعذر تغيير كلمة السر. | ForgotPassword.tsx, ProfileForm.tsx | tone |
| تعذر إعادة إرسال الكود. | ForgotPassword.tsx, RegistrationOtpForm.tsx | tone |
| اختر طريقة الدفع | Payment.tsx | ok |
| كمّل رقم الهاتف وصورة الإيصال | Payment.tsx | ok |
| تعذر تحميل بيانات الكورس. حدّث الصفحة وحاول مرة أخرى. | Payment.tsx | tone |
| رقم الموبايل أو كلمة السر غير صحيحة. | SubscriptionEntry.tsx, AuthModal.tsx, api.ts +1 | ok |
| هذا حساب أدمن. استخدم صفحة دخول الأدمن. | SubscriptionEntry.tsx, AuthModal.tsx, AuthService.php | ok |
| الحساب موقوف. تواصل مع الإدارة. | SubscriptionEntry.tsx, AuthModal.tsx | ok |
| تعذر الاتصال بالسيرفر. حاول مرة ثانية. | SubscriptionEntry.tsx | tone |
| من فضلك اكتب الاسم. | SubscriptionEntry.tsx, RegisterForm.tsx, AuthController.php +1 | ok |
| حصل خطأ، حاول مرة ثانية. | SubscriptionEntry.tsx | tone |
| تعذر الاتصال بالسيرفر. حاول مرة تانية. | AuthModal.tsx | tone |
| حصل خطأ، حاول تاني. | AuthModal.tsx | ok |
| البريد الإلكتروني مسجل بالفعل. سجّل دخولك بدلاً من ذلك. | RegisterForm.tsx | ok |
| رقم الموبايل مسجل بالفعل. | RegisterForm.tsx, AccountIdentity.php | ok |
| رقم الموبايل ده مسجل بالفعل. اكتب كلمة السر لتسجيل الدخول. | RegisterForm.tsx | ok |
| البريد ده مسجل بالفعل. سجّل دخولك برقم الموبايل وكلمة السر الخاصين بالحساب. | RegisterForm.tsx | ok |
| البريد لم يتم تفعيله بعد. أرسلنا كود جديد — اكتبه هنا لتفعيل الحساب. | RegistrationOtpForm.tsx | ok |
| البريد لم يتم تفعيله بعد. اكتب آخر كود وصلك، أو اضغط «إعادة إرسال الكود» بعد قليل. | RegistrationOtpForm.tsx | ok |
| تعذر التحقق من الكود. | RegistrationOtpForm.tsx | tone |
| تعذر الاتصال بالسيرفر | SessionStatus.tsx | tone |
| تعذر حفظ بيانات الحساب. | ProfileForm.tsx | tone |
| تأكيد كلمة السر الجديدة غير مطابق. | ProfileForm.tsx, PasswordRecoveryController.php, ProfileController.php | ok |
| القائمة تحدّثت. حاول الترتيب تاني. | CourseEditor.tsx | ok |
| تعذر حفظ ترتيب الدروس. | CourseEditor.tsx | tone |
| تعذر حفظ ترتيب الوحدات. | CourseEditor.tsx | tone |
| السعر بعد الخصم يجب أن يكون أقل من السعر الأصلي. | CourseMetaModal.tsx, CoursesPanel.tsx, CourseController.php | tone |
| تعذر حفظ التعديلات. | CourseMetaModal.tsx | tone |
| تعذر تحميل الكورسات. | CoursesPanel.tsx, UsersListPanel.tsx | tone |
| تعذر إضافة الكورس. | CoursesPanel.tsx | tone |
| تم إنشاء كورس "${course.title}" لكن تعذر رفع صورة الغلاف. ارفعها من صفحة تعديل الكورس. | CoursesPanel.tsx | tone |
| تعذر حذف الكورس. | CoursesPanel.tsx | tone |
| صيغة الفيديو غير مدعومة. الصيغ المسموحة: MP4 أو WebM أو MOV. | LessonEditorForm.tsx, LessonController.php | ok |
| حجم الفيديو أكبر من المسموح. الحد الأقصى 500 ميجابايت. | LessonEditorForm.tsx, LessonController.php | ok |
| صيغة الصورة غير مدعومة. الصيغ المسموحة: JPG أو PNG أو WebP. | LessonEditorForm.tsx, LessonController.php | ok |
| حجم صورة الفيديو أكبر من المسموح. الحد الأقصى 5 ميجابايت. | LessonEditorForm.tsx, LessonController.php | ok |
| تعذر حفظ الدرس. حاول مرة أخرى. | LessonEditorForm.tsx | tone |
| تعذر تحميل الإيصال | PaymentsPanel.tsx | tone |
| تعذر تحميل الإعدادات. | SettingsPanel.tsx | tone |
| تعذر حفظ الإعدادات. | SettingsPanel.tsx | tone |
| المعرف المفترض يكون بالشكل GTM-XXXXXXX (أحرف إنجليزية كبيرة وأرقام). | SettingsPanel.tsx | ok |
| حجم الملف أكبر من المسموح. الحد الأقصى ${limit} ميجابايت. | TestimonialsPanel.tsx | ok |
| اختر الملف الذي تريد رفعه. | TestimonialsPanel.tsx, TestimonialController.php | ok |
| تعذر رفع الملف. | TestimonialsPanel.tsx | tone |
| تعذر إضافة المشترك. | UsersListPanel.tsx | tone |
| تعذر حذف المشترك. | UsersListPanel.tsx | tone |
| الحساب ده مش حساب أدمن. | admin-auth.ts | ok |
| العنصر المطلوب غير موجود. | api.ts | ok |
| حجم الملف أكبر من الحد المسموح به على السيرفر. | api.ts | ok |
| تم تجاوز عدد المحاولات المسموح بها، حاول مرة أخرى بعد قليل. | api.ts, app.php | tone |
| الخدمة غير متاحة حالياً، حاول بعد قليل. | api.ts | ok |
| ${field} مطلوب. | api.ts | ok |
| ${field} غير صحيح. | api.ts | ok |
| ${field} مسجل بالفعل. | api.ts | ok |
| ${field} يجب ألا يقل عن ${minimum} حروف أو أرقام. | api.ts | tone |
| ${field} المحدد غير صالح. | api.ts | ok |
| انتهت جلسة الدخول. سجّل الدخول مرة أخرى. | api.ts | tone |
| هذا الحساب موقوف. تواصل مع الإدارة. | api.ts, AuthService.php | ok |
| حصل خطأ، حاول مرة تانية. | api.ts | ok |
| تعذر الاتصال بالسيرفر. تأكد إن الباك شغال. | api.ts | B2 |
| يجب تسجيل الدخول أولًا. | auth-context.tsx | tone |
| تعذر إرسال الكود الآن، حاول مرة أخرى بعد قليل. | OtpDeliveryException.php | tone |
| لازم تنتظر 60 ثانية قبل إعادة إرسال الكود. | OtpSendLimitException.php | ok |
| تم تجاوز الحد اليومي للكود. حاول غداً أو تواصل مع الدعم. | OtpSendLimitException.php | ok |
| ترتيب الوحدات مطلوب. | CourseUnitController.php | ok |
| ترتيب الوحدات غير صالح. | CourseUnitController.php | ok |
| لا يمكن تكرار الوحدة في الترتيب. | CourseUnitController.php | ok |
| نسبة الخصم يجب أن تكون أقل من 100%. | DiscountCodeController.php | tone |
| ترتيب الدروس مطلوب. | LessonController.php | ok |
| ترتيب الدروس غير صالح. | LessonController.php | ok |
| لا يمكن تكرار الدرس في الترتيب. | LessonController.php | ok |
| ملف الفيديو المرفوع غير صالح. | LessonController.php | ok |
| صورة الفيديو المصغرة غير صالحة. | LessonController.php | ok |
| رابط الفيديو أو كود التضمين غير صالح. | LessonController.php | ok |
| صيغة الإعدادات غير صحيحة. | SettingsController.php | ok |
| معرف GTM غير صحيح. المفترض يبدأ بـ GTM- ويحتوي أحرف كبيرة وأرقام. | SettingsController.php | ok |
| قيمة التفعيل غير صحيحة. | SettingsController.php | ok |
| اختر نوع رأي العميل. | TestimonialController.php | ok |
| نوع رأي العميل غير صحيح. | TestimonialController.php | ok |
| ملف الصورة غير صالح. | TestimonialController.php | ok |
| صيغة الملف غير مدعومة لهذا النوع. | TestimonialController.php | ok |
| صيغة الفيديو غير مدعومة. استخدم MP4 أو WebM أو MOV. | TestimonialController.php | ok |
| حجم الملف أكبر من الحد المسموح. | TestimonialController.php | ok |
| من فضلك اكتب اسم المشترك. | UserController.php | ok |
| من فضلك اكتب كلمة السر. | UserController.php, AuthController.php | ok |
| الكورس المحدد غير موجود. | UserController.php | ok |
| تاريخ انتهاء الاشتراك يجب أن يكون بعد تاريخ البداية. | UserController.php | tone |
| الاسم يجب ألا يزيد عن 255 حرفًا. | AuthController.php, ProfileController.php | tone |
| البريد الإلكتروني مطلوب. | AuthController.php | ok |
| البريد الإلكتروني غير صحيح. | AuthController.php | ok |
| من فضلك اكتب كود التحقق. | AuthController.php, PasswordRecoveryController.php | ok |
| كود التحقق يجب أن يكون 5 أرقام. | AuthController.php, PasswordRecoveryController.php | tone |
| من فضلك اكتب رقم الموبايل. | AuthController.php, AccountIdentity.php | ok |
| رقم الموبايل غير صحيح. اكتب 10 أرقام بعد كود مصر +20. | AuthController.php, AccountIdentity.php | B3 |
| نوع تسجيل الدخول غير صحيح. | AuthController.php | ok |
| من فضلك اكتب البريد الإلكتروني. | PasswordRecoveryController.php, AccountIdentity.php | ok |
| من فضلك اكتب كلمة السر الجديدة. | PasswordRecoveryController.php, ProfileController.php | ok |
| كلمة السر الجديدة يجب ألا تقل عن 8 حروف أو أرقام. | PasswordRecoveryController.php, ProfileController.php | tone |
| كود التحقق غير صحيح. | PasswordRecoveryController.php, EmailOtpService.php | ok |
| من فضلك اكتب كلمة السر الحالية. | ProfileController.php | ok |
| كلمة السر الحالية غير صحيحة. | ProfileController.php | ok |
| البريد الإلكتروني غير موجود. سجّل من جديد. | AuthService.php | ok |
| البريد الإلكتروني غير مفعّل. أكمل إدخال كود التحقق. | AuthService.php | ok |
| هذا الحساب ليس حساب أدمن. | AuthService.php | ok |
| بعض الوحدات لا تنتمي إلى هذا الكورس. | CourseManagementService.php | ok |
| قائمة الوحدات تغيّرت. حدّث الصفحة وحاول مرة أخرى. | CourseManagementService.php | tone |
| كود الخصم غير صالح أو غير مفعّل. | DiscountCodeService.php | ok |
| كود الخصم لم يبدأ بعد. | DiscountCodeService.php | ok |
| انتهت صلاحية كود الخصم. | DiscountCodeService.php | ok |
| كود الخصم غير متاح لهذا الكورس. | DiscountCodeService.php | ok |
| سعر الكورس أقل من الحد الأدنى لاستخدام الكود. | DiscountCodeService.php | I25 |
| تم الوصول للحد الأقصى لاستخدام كود الخصم. | DiscountCodeService.php | ok |
| استخدمت كود الخصم من قبل. | DiscountCodeService.php | ok |
| قيمة الخصم يجب أن تترك مبلغًا نهائيًا لا يقل عن جنيه واحد. | DiscountCodeService.php | I25 |
| الكود منتهي أو غير صالح. اطلب كودًا جديدًا. | EmailOtpService.php | ok |
| تم تجاوز عدد المحاولات. اطلب كودًا جديدًا. | EmailOtpService.php | ok |
| بعض الدروس لا تنتمي إلى هذه الوحدة. | LessonService.php | ok |
| قائمة الدروس تغيّرت. حدّث الصفحة وحاول مرة أخرى. | LessonService.php | tone |
| هذا الكورس مجاني ولا يحتاج إلى عملية دفع. | PaymentService.php | ok |
| أنت مشترك بالفعل في هذا الكورس. | PaymentService.php | ok |
| لا يمكن حذف حساب أدمن من قائمة المشتركين. | UserService.php | ok |
| البريد الإلكتروني مسجل بالفعل. | AccountIdentity.php | ok |

</details>

## By page

How many issues affect each page. One issue can affect several pages, so the columns add up to more than the totals above.

| Page | 🔴 | 🟠 | 🟡 | Issues |
|---|---|---|---|---|
| Home | 0 | 4 | 7 | I6, I12, I14, I20, P2, P3, P6, P7, P8, P9, P10 |
| Features | 0 | 2 | 2 | I14, I23, P4, P5 |
| Testimonials | 0 | 1 | 1 | I12, P1 |
| Offline | 0 | 3 | 0 | I6, I14, I15 |
| Pricing | 0 | 4 | 1 | I4, I6, I14, I23, P7 |
| FAQ | 0 | 6 | 0 | I3, I4, I5, I6, I10, I24 |
| Payment | 2 | 8 | 2 | B1, B2, I1, I2, I3, I10, I11, I14, I16, I25, P11, P15 |
| Auth | 3 | 3 | 2 | B1, B2, B3, I6, I9, I16, P12, P15 |
| Forgot/reset password | 1 | 2 | 0 | B2, I13, I16 |
| Academy | 0 | 1 | 2 | I20, P6, P15 |
| Course page | 3 | 3 | 0 | B1, B2, B5, I7, I16, I22 |
| Dashboard | 2 | 1 | 2 | B1, B2, I8, P7, P15 |
| Profile | 1 | 1 | 0 | B3, I16 |
| Privacy | 0 | 2 | 0 | I18, I20 |
| Terms | 1 | 4 | 0 | B4, I3, I4, I19, I20 |
| Error pages | 0 | 1 | 1 | I16, P13 |
| Emails | 0 | 3 | 0 | I13, I17, I20 |
| Metadata | 0 | 2 | 0 | I20, I21 |
| Admin | 0 | 1 | 3 | I12, P6, P7, P14 |

## Decisions needed from Mahmoud

1. **Tone.** Recommended: light Egyptian everywhere a student reads, including errors and emails. The legal pages are in Egyptian now; the lawyer should advise on their final wording.
2. **Brand name.** Confirm «محمود الشريف», `Mahmoud ElSherief` and «أكاديمية محمود الشريف», and where each is used. (I20)
3. **Terms.** «وحدة» or «قسم»? «ورشة حضورية» or «كورس أوفلاين»?
4. **Students outside Egypt.** Accept them or not? (B3)
5. **Wallets.** Vodafone Cash only, or any mobile wallet? (I10)
6. **Refunds.** 48 hours from payment or from activation? How should a student ask? (I4)
7. **Free lessons.** Open more, or change the FAQ to one? (I5)
8. **Telegram and Zoom.** How and when does a student get them? (I23)
9. **Missing FAQ facts.** Course length, certificate, editing app, who answers questions. (I24)
10. **Legal pages.** They're real content, but need a lawyer and the legal seller's name. (B4, I18, I19)
11. **Code email.** Approve the subject, signature and colours. (I17)
12. **Unnamed lessons** in unit 4. (B5)
