/**
 * All user-facing Arabic content.
 * Replace placeholder text with real copy when ready.
 */

export const navItems = [
  { id: "hero", label: "الرئيسية", number: "01" },
  { id: "about", label: "من أنا", number: "02" },
  { id: "audience", label: "لمين الكورس", number: "03" },
  { id: "course", label: "محتوى الكورس", number: "04" },
  { id: "features", label: "المميزات", number: "05" },
  { id: "testimonials", label: "آراء العملاء", number: "06" },
  { id: "offline", label: "كورس أوفلاين", number: "07" },
  { id: "pricing", label: "الاشتراك", number: "08" },
  { id: "faq", label: "الأسئلة الشائعة", number: "09" },
  { id: "contact", label: "تواصل معانا", number: "10" },
] as const;

export const heroContent = {
  eyebrow: "كورس أوفلاين وأونلاين · القاهرة",
  title: "اتقن فن التصوير بالموبايل",
  subtitle: "كورس عملي مع محمود شريف — من الصفر لمستوى احترافي",
};

export const aboutContent = {
  eyebrow: "من أنا",
  title: {
    before: "مصور",
    highlight: "بشغف",
    after: "وحب التعليم",
  },
  paragraphs: [
    "أنا مصور محترف بخبرة تتعدى 13 سنة في مجال التصوير بالموبايل والكاميرات الاحترافية. اشتغلت مع علامات تجارية كبرى ودربت مئات الطلاب على فن التقاط اللحظة بأبسط الأدوات.",
    "إيماني الكامل إن أحسن كاميرا هي اللي معاك دلوقتي. الكورس ده خلاصة سنين من التجربة، مصمم بطريقة عملية تخليك تشوف نتايج من أول أسبوع.",
  ],
  stats: [
    { value: 8, suffix: "+", label: "سنوات خبرة" },
    { value: 500, suffix: "+", label: "طالب وطالبة" },
    { value: 25, suffix: "", label: "ورشة عمل" },
    { value: 1200, suffix: "+", label: "مشروع منشور" },
  ],
};

export const courseContent = {
  eyebrow: "محتوى الكورس",
  title: {
    before: "رحلة كاملة في",
    highlight: "٤ أقسام",
    after: "متكاملة",
  },
  brief:
    "كل قسم مبني على اللي قبله. هتنتقل من الأساسيات لمستوى احترافي بطريقة منظمة وممتعة.",
  sections: [
    {
      number: "01",
      title: "أساسيات التصوير بالموبايل",
      duration: "",
      durationHours: 0,
      lessons: [
        { title: "تجهيز الموبايل قبل التصوير" },
        { title: "أفضل إعدادات الكاميرا (الجريد)" },
        { title: "أفضل إعدادات الكاميرا (الليفل)" },
        { title: "فهم جودة الفيديو والفريم" },
        { title: "تثبيت الفوكس والإضاءة" },
      ],
    },
    {
      number: "02",
      title: "التصوير الحركي والزوايا",
      duration: "",
      durationHours: 0,
      lessons: [
        { title: "قواعد التكوين والإطار" },
        { title: "زوايا التصوير" },
        { title: "أنواع اللقطات" },
      ],
    },
    {
      number: "03",
      title: "إتقان الإضاءة",
      duration: "",
      durationHours: 0,
      lessons: [
        { title: "اتجاه الإضاءة" },
        { title: "توزيع الإضاءة داخل الاستديو" },
        { title: "التحكم في الظل والنور باستخدام الريفلاكتور" },
        { title: "أنواع الإضاءات" },
      ],
    },
    {
      number: "04",
      title: "المونتاج",
      duration: "",
      durationHours: 0,
      lessons: [
        { title: "ترتيب اللقطات وطريقة القص (الجزء الأول)" },
        { title: "ترتيب اللقطات وطريقة القص (الجزء التاني)" },
        { title: "إزاي تعمل إضافة لصورة / فيديو / لوجو" },
        { title: "إزاي تعمل انتقالات مع ساوند إيفكت" },
        { title: "إزاي تعمل ترانزيشن خارجي" },
        { title: "إزاي تعمل أنيميشن على الفيديو" },
        { title: "الكتابة اليدوية والتلقائية على الفيديو" },
        { title: "طريقة إظهار كتابة خلف العنصر" },
        { title: "key frame" },
        { title: "شغل البشرة وإضاءات الفيديو وألوانه" },
        { title: "مونتاج جاهز بالقوالب" },
        { title: "إزالة الكروما الخضراء" },
        { title: "الماسك وطريقة الظهور بشخصيتين في نفس المشهد" },
        { title: "إزاي أعمل تصدير للفيديو النهائي" },
      ],
    },
  ],
};

/**
 * Dynamically compute course stats from the sections array.
 *
 * - `sections`: number of sections
 * - `lessons` : total number of lessons across all sections
 *
 * Hours are no longer shown; `durationHours` stays on each section for future use.
 */
export function getCourseStats() {
  const totalLessons = courseContent.sections.reduce(
    (sum, section) => sum + section.lessons.length,
    0
  );

  return [
    { label: "أقسام", value: courseContent.sections.length },
    { label: "محاضرات", value: totalLessons },
  ];
}

/**
 * Convert a number (or string of digits) to Arabic-Indic numerals.
 * 4 → "٤"     28 → "٢٨"     9 → "٩"
 */
export function toArabicDigits(n: number | string): string {
  return String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
}

export const audienceContent = {
  eyebrow: "لمين الكورس",
  title: {
    before: "الكورس ده",
    highlight: "ليك",
    after: "لو…",
  },
  items: [
    {
      icon: "ShoppingBag",
      title: "بتبيع منتجات أون لاين",
      description: "عايز تطلّع صور منتجاتك احترافية تجذب العميل من أول نظرة.",
    },
    {
      icon: "Instagram",
      title: "صاحب محتوى على السوشيال ميديا",
      description: "وعايز ترفع جودة محتواك البصري",
    },
    {
      icon: "Briefcase",
      title: "صاحب مشروع صغير",
      description: "بتصور خدماتك أو منتجاتك بنفسك وعايز نتايج احترافية",
    },
    {
      icon: "Camera",
      title: "مبتدئ في التصوير",
      description: "ومش قادر تشتري كاميرا احترافية دلوقتي",
    },
    {
      icon: "Smartphone",
      title: "صاحب موبايل وعايز تستفيد منه",
      description: "ومش عارف إزاي تطلع منه أحسن صور ممكنة",
    },
    {
      icon: "Heart",
      title: "بتحب توثق ذكرياتك",
      description: "بشكل يستحق إنه يتحفظ ويتشاف",
    },
  ],
};

export const testimonialsContent = {
  eyebrow: "آراء طلابي",
  title: {
    before: "نتايج",
    highlight: "حقيقية",
    after: "لطلاب حقيقيين",
  },
  brief: "مش مجرد كلام — ده شغل طلابي بعد الكورس وردود أفعالهم.",
  imagesHeading: "رسايل من طلابي",
  videosHeading: "أراء بعض الطلاب على إنستجرام", // static Instagram reels section
  uploadedVideosHeading: "مقاطع من الطلاب", // admin-uploaded videos section (shown only when any exist)
  // Placeholder testimonial images (WhatsApp screenshots placeholders)
  images: [
    { src: "/testimonials/1.jpeg", alt: "رسالة من طالب", aspect: "tall" },
    { src: "/testimonials/2.jpeg", alt: "رسالة من طالب", aspect: "wide" },
    { src: "/testimonials/3.jpeg", alt: "رسالة من طالب", aspect: "square" },
    { src: "/testimonials/4.jpeg", alt: "رسالة من طالب", aspect: "tall" },
    { src: "/testimonials/5.jpeg", alt: "رسالة من طالب", aspect: "wide" },
  ],
  // Placeholder Instagram embed URLs - replace with real ones
  videos: [
    { permalink: "https://www.instagram.com/reel/DW9pqLgEo6c" },
    { permalink: "https://www.instagram.com/reel/DWzTst7AUhi" },
    { permalink: "https://www.instagram.com/reel/DWhDdSQE15Z" },
    { permalink: "https://www.instagram.com/reel/DS4o0-1DLXZ" },
    { permalink: "https://www.instagram.com/reel/DSzgOLSDCu8" },
    { permalink: "https://www.instagram.com/reel/DSuNV8_DDUj" },
    { permalink: "https://www.instagram.com/reel/DSwu4EgDA-I" },
  ],
};

export const contactContent = {
  eyebrow: "اتصل بنا",
  title: {
    before: "جاهز",
    highlight: "تبدأ",
    after: "رحلتك؟",
  },
  brief: "اختار الطريقة الأنسب ليك للتواصل، وهنرد عليك في أقرب وقت.",
  buttons: [
    { type: "phone", label: "اتصل بنا", value: "+201012205238", icon: "Phone" },
    { type: "whatsapp", label: "واتساب", value: "ابعت رسالة", icon: "MessageCircle" },
    { type: "email", label: "البريد الإلكتروني", value: "mahmoudsherief6@gmail.com", icon: "Mail" },
  ],
  socialHeading: "تابعنا على السوشيال ميديا",
};

export const featuresContent = {
  eyebrow: "مميزات الكورس",
  title: {
    before: "ليه الكورس ده",
    highlight: "مختلف",
    after: "",
  },
  brief: "مش بس فيديوهات. تجربة تعليم كاملة تفضل معاك طول عمرك.",
  items: [
    {
      icon: "RefreshCw",
      title: "تحديثات مستمرة",
      description: "إضافات وتطويرات على محتوى الكورس بشكل دائم.",
    },
    {
      icon: "Infinity",
      title: "وصول مدى الحياة",
      description: "استمتع بالكورس مدى الحياة وبشكل دائم دون أي قيود.",
    },
    {
      icon: "Send",
      title: "مجتمع تليجرام خاص",
      description: "مجتمع حصري للمشتركين فقط للمتابعة، الأسئلة، وتبادل الخبرات.",
    },
    {
      icon: "Video",
      title: "زوم ميتينج خاص",
      description: "جلسة Zoom مباشرة (مرة واحدة) لكل مشترك داخل مجموعته.",
    },
    {
      icon: "MessageCircle",
      title: "قناة واتس اب للتحديثات",
      description: "كل جديد عن تحديثات الكورس ومواعيد الراوند وورك شوب.",
    },
  ],
};

export const whatsappChannelContent = {
  heading: "اشترك في قناة الواتساب",
  tagline: "معلومات تصوير، تحديثات الكورس، ومواعيد الورش العملية — أول باول",
  bullets: [
    { icon: "Camera", text: "نصائح تصوير قصيرة ومجانية" },
    { icon: "Bell", text: "إعلان مواعيد الورش العملية (مطاعم، ملابس، منتجات)" },
    { icon: "CalendarClock", text: "الإعلان عن مواعيد الكورس الأوفلاين" },
    { icon: "GraduationCap", text: "تحديثات الكورس وأخبار جديدة" },
  ],
  cta: "اشترك في القناة",
};

export const pricingContent = {
  eyebrow: "اشتراك الكورس الأون لاين",
  title: {
    before: "ابدأ رحلتك بسعر",
    highlight: "الإطلاق",
    after: "",
  },
  brief: "اشتراك في نسخة الكورس الأون لاين — فرصة محدودة بمناسبة إطلاق الكورس.",
  originalPrice: "1998",
  discountedPrice: "999",
  currency: "ج.م",
  discountBadge: "خصم 50% لفترة محدودة",
  ctaLabel: "اشترك الآن",
  ctaHref: "/subscribe",
  guarantee: {
    title: "ضمان الاسترجاع",
    description: "لو محتوى الكورس مش عاجبك لأي سبب، نرجّعلك فلوسك كاملة خلال 48 ساعة من الشراء. بدون أسئلة.",
    duration: "48 ساعة",
  },
};

export const offlineCourseContent = {
  eyebrow: "كورس أوفلاين",
  title: {
    before: "تجربة",
    highlight: "عملية حضورية",
    after: "",
  },
  // REVIEW-ONLY FLAG: when true, shows the scheduled-course preview below the waitlist block.
  // Set to false (or delete) once review is done, so only the waitlist shows until a real course is scheduled.
  showScheduledPreview: false,

  // Toggle between two states by flipping isScheduled.
  // When true, fill in `scheduled` with real details. When false, show the waitlist CTA.
  isScheduled: false,
  // Placeholder values below — replace with the real course details before flipping isScheduled.
  scheduled: {
    governorate: "القاهرة",
    date: "من 15 لـ 19 ديسمبر 2026",
    time: "من 10 صباحاً لـ 4 عصراً",
    location: "استوديو محمود شريف، مدينة نصر",
    mapUrl: "",         // Google Maps link (optional)
    price: "1,999 ج.م",
    earlyBirdPrice: "1,500 ج.م",
    earlyBirdNote: "سعر خاص لأول 10 مقاعد",
    seatsRemaining: "7 مقاعد متاحة",
    ctaLabel: "احجز مكانك دلوقتي",
    ctaHref: "/payment?type=offline",
  },
  notScheduled: {
    headline: "مفيش كورس أوفلاين محدد حالياً",
    description: "بنحضّر الدفعة الجاية بكل اهتمام. ابعتلنا رسالة على الواتساب وأول ما نحدّد موعد، هتكون أول واحد يعرف.",
    ctaLabel: "اشترك في القائمة",
    // Uses config.whatsappDetails — the component should import from config
  },
};

export const faqContent = {
  eyebrow: "أسئلة شائعة",
  title: {
    before: "كل اللي محتاج",
    highlight: "تعرفه",
    after: "",
  },
  brief: "لسه عندك سؤال؟ ابعتلنا على الواتساب.",
  items: [
    {
      question: "محتاج أكون عندي خبرة في التصوير قبل الكورس؟",
      answer: "لا خالص. الكورس من الصفر، ومصمم بحيث أي حد معاه موبايل سمارت يقدر يلحق من أول درس.",
    },
    {
      question: "موبايلي عادي، هينفع أستفيد من الكورس؟",
      answer: "أيوة. المطلوب الوحيد هو موبايل سمارت — iPhone أو Android — من أي فئة. الكورس بيعلّمك تطلّع أقصى استفادة من اللي معاك.",
    },
    {
      question: "الدروس بأي لغة ولهجة؟",
      answer: "الكورس كله بالعربي المصري الدارج. بدون أي تعقيد أو مصطلحات صعبة.",
    },
    {
      question: "لما أشتري الكورس، مدة الوصول قد إيه؟",
      answer: "وصول مدى الحياة. دفعة واحدة، وهتقدر تدخل على المحتوى في أي وقت، بدون أي اشتراكات.",
    },
    {
      question: "لو مش عاجبني المحتوى، أقدر أرجّع فلوسي؟",
      answer: "أيوة. عندك ضمان استرجاع كامل خلال 48 ساعة من الشراء، بدون أسئلة. لو مش عاجبك، نرجّعلك مبلغك بالكامل.",
    },
    {
      question: "إزاي أقدر أدفع؟",
      answer: "دلوقتي بندعم الدفع عن طريق InstaPay و Vodafone Cash. بتدفع وبترفع إيصال الدفع من خلال الموقع، وبيتم تفعيل حسابك خلال ساعات.",
    },
    {
      question: "فيه دروس أقدر أشوفها مجاناً قبل الشراء؟",
      answer: "أيوة. في 2-3 دروس متاحة مجاناً عشان تاخد فكرة عن أسلوب الشرح والمحتوى قبل ما تقرر.",
    },
    {
      question: "الكورس بيتحدّث ولا هو ثابت؟",
      answer: "بيتحدّث بشكل مستمر. أي جديد في عالم التصوير بالموبايل (تطبيقات، تقنيات، إعدادات) بنضيفه للكورس وبيوصلك مجاناً.",
    },
  ],
};

export const footerContent = {
  tagline: "كل صورة بتحكي حكاية. تعلّم تحكي حكايتك.",
  copyright: "© ٢٠٢٥ Mahmoud Sherief. جميع الحقوق محفوظة.",
  navHeading: "روابط سريعة",
};
