import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight, ArrowLeft, Camera,
  Sparkles, Landmark, Calendar, Clock, MapPin,
  Infinity as InfinityIcon, RefreshCw, Video, MessageCircle,
  Send, UserPlus, HelpCircle,
  Copy, Check, Info, ImageUp, X, CheckCircle2, Loader2, CalendarX, ExternalLink,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { config } from "@/lib/config";
import { featuresContent, offlineCourseContent } from "@/lib/content";
import { useCourses } from "@/lib/courses-store";
import type { Course } from "@/lib/academy-data";
import { coursePriceDisplay, discountBadgeLabel } from "@/lib/course-price";
import { useAuth } from "@/lib/auth-context";
import { useAuthModal } from "@/lib/auth-modal-context";
import { apiRequest, friendlyApiError, getStudentToken } from "@/lib/api";
import { PaymentSuccessModal, METHOD_LABELS, type PaymentSuccessPaymentData } from "@/components/payment/PaymentSuccessModal";
import { useSubscriptionStatus } from "@/lib/subscription";
import { trackEvent } from "@/lib/analytics";

type Variant = "online" | "offline";
type PaymentMethod = "vodafone_cash" | "instapay" | "";

const featureIconMap = {
  Infinity: InfinityIcon,
  RefreshCw,
  Send,
  Video,
  MessageCircle,
};

/**
 * Mask an Arabic (or any) full name for privacy display.
 * Shows the FIRST word fully; each subsequent word becomes its first letter + "***".
 * Example: "محمود الشريف محمد علي" → "محمود ش*** م*** ع***"
 */
function maskHolderName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0];
  const [first, ...rest] = parts;
  // Array.from splits by code point, so a non-BMP first character isn't cut in half.
  return [first, ...rest.map((w) => (Array.from(w)[0] ?? "") + "***")].join(" ");
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="flex shrink-0 items-center gap-2 text-sm font-bold px-4 py-2 rounded-full border border-[var(--color-border)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] transition-colors"
    >
      {copied ? (
        <Check size={14} strokeWidth={2.5} className="text-green-500" />
      ) : (
        <Copy size={14} strokeWidth={2} />
      )}
      {copied ? "تم النسخ!" : label}
    </button>
  );
}

function CombinedSummaryCard({ isOffline, course }: { isOffline: boolean; course: Course | undefined }) {
  const { scheduled } = offlineCourseContent;
  // Online prices come from the API (admin panel); the offline workshop has no course row.
  const price = coursePriceDisplay(course);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
      className="bg-[var(--color-card)] border border-[var(--color-border)] rounded-3xl overflow-hidden"
    >
      {/* Price section — top of card */}
      <div className="p-6 md:p-7 text-center border-b border-dashed border-[var(--color-border)]">
        {isOffline ? (
          <>
            <div className="inline-flex items-center gap-2 bg-[var(--color-secondary)] text-[#1A1A1A] px-3 py-1 rounded-full text-xs font-bold mb-3">
              <Sparkles size={11} strokeWidth={2.5} />
              {scheduled.earlyBirdNote}
            </div>
            <div className="flex items-baseline justify-center gap-2 mb-1">
              <span className="text-lg text-[var(--color-muted)] line-through tabular">{scheduled.price}</span>
            </div>
            <div className="flex items-baseline justify-center gap-2">
              <span
                className="text-4xl md:text-5xl font-black text-[var(--color-secondary)] tabular leading-none"
                style={{ fontFamily: "var(--font-display)" }}
              >
                {scheduled.earlyBirdPrice}
              </span>
            </div>
            <p className="mt-3 text-xs text-[var(--color-muted)]">{scheduled.seatsRemaining}</p>
          </>
        ) : (
          <>
            <div className="inline-flex items-center gap-2 bg-[var(--color-secondary)] text-[#1A1A1A] px-3 py-1 rounded-full text-xs font-bold mb-3">
              {discountBadgeLabel(price)}
            </div>
            {price?.original && (
              <div className="flex items-baseline justify-center gap-2 mb-1">
                <span className="text-lg text-[var(--color-muted)] line-through tabular">{price.original}</span>
                <span className="text-xs text-[var(--color-muted)] uppercase tracking-widest">{price.currency}</span>
              </div>
            )}
            <div className="flex items-baseline justify-center gap-2">
              <span
                className="text-4xl md:text-5xl font-black text-[var(--color-fg)] tabular leading-none"
                style={{ fontFamily: "var(--font-display)" }}
              >
                {price ? price.final : <span className="inline-block w-24 h-10 rounded-lg bg-[var(--color-border)] animate-pulse align-middle" aria-label="جاري تحميل السعر" />}
              </span>
              {price && (
                <span className="text-base font-bold text-[var(--color-fg)]" style={{ fontFamily: "var(--font-display)" }}>
                  {price.currency}
                </span>
              )}
            </div>
            <p className="mt-3 text-xs text-[var(--color-muted)]">هو ده المبلغ المطلوب تحويله</p>
          </>
        )}
      </div>

      {/* Features / Details section — bottom of card */}
      <div className="p-6 md:p-7">
        <h3
          className="text-sm font-black text-[var(--color-fg)] mb-4 uppercase tracking-wider"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {isOffline ? "تفاصيل الورشة" : "اللي هتحصل عليه"}
        </h3>

        {isOffline ? (
          <ul className="space-y-3">
            {[
              { icon: Landmark, label: "المحافظة", value: scheduled.governorate },
              { icon: Calendar, label: "التاريخ", value: scheduled.date },
              { icon: Clock, label: "الوقت", value: scheduled.time },
              { icon: MapPin, label: "المكان", value: scheduled.location },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.label} className="flex items-start gap-2.5">
                  <Icon size={16} strokeWidth={1.75} className="text-[var(--color-secondary)] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-xs text-[var(--color-muted)] mb-0.5">{item.label}</div>
                    <div className="text-sm font-bold text-[var(--color-fg)]">{item.value || "—"}</div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <ul className="space-y-3">
            {featuresContent.items.map((feature) => {
              const Icon = featureIconMap[feature.icon as keyof typeof featureIconMap];
              return (
                <li key={feature.title} className="flex items-start gap-2.5">
                  <span className="grid place-items-center w-6 h-6 shrink-0 rounded-full bg-[var(--color-secondary)]/15 text-[var(--color-secondary)] mt-0.5">
                    {Icon && <Icon size={12} strokeWidth={2.5} />}
                  </span>
                  <span className="text-sm text-[var(--color-fg)]">{feature.title}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </motion.div>
  );
}

function PaymentMethodsBlock({ method }: { method: PaymentMethod }) {
  const { paymentAccounts } = config;
  // Both methods share the same account (see the note above paymentAccounts in lib/config.ts).
  const sharedNumber = paymentAccounts.vodafone.number;
  const sharedHolder = paymentAccounts.vodafone.holderName;

  return (
    <div>
      <h2
        className="text-xl md:text-2xl font-black text-[var(--color-fg)] mb-5"
        style={{ fontFamily: "var(--font-display)" }}
      >
        طريقة الدفع
      </h2>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="bg-[var(--color-card)] border border-[var(--color-border)] rounded-3xl p-5 md:p-7"
      >
        {/* Top row — both method logos */}
        <div className="flex items-center gap-3 md:gap-4 mb-5 pb-5 border-b border-dashed border-[var(--color-border)]">
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <img
              src="/wallet.png"
              alt=""
              className="h-10 w-10 object-contain shrink-0"
              onError={(e) => { e.currentTarget.style.display = "none"; }}
            />
            <span className="font-black text-[var(--color-fg)]" style={{ fontFamily: "var(--font-display)" }}>
              محفظة
            </span>
          </div>

          <span className="text-[var(--color-muted)] font-bold text-sm shrink-0">أو</span>

          <div className="flex items-center gap-2.5 flex-1 min-w-0 justify-end">
            <span className="font-black text-[var(--color-fg)]" style={{ fontFamily: "var(--font-display)" }}>
              إنستاباي
            </span>
            <img
              src="/instapay-icon.png"
              alt=""
              className="h-10 w-10 object-contain shrink-0"
              onError={(e) => { e.currentTarget.style.display = "none"; }}
            />
          </div>
        </div>

        {/* Shared number */}
        <div className="mb-5">
          <p className="text-xs text-[var(--color-muted)] mb-1.5 uppercase tracking-widest">رقم الحساب</p>
          <div className="flex items-center gap-3 flex-wrap">
            <p
              className="text-2xl md:text-3xl font-black text-[var(--color-fg)] tabular"
              style={{ fontFamily: "var(--font-display)" }}
              dir="ltr"
            >
              {sharedNumber}
            </p>
            <CopyButton text={sharedNumber} label="نسخ الرقم" />
          </div>
          {/* Shown only once the student has picked InstaPay in the upload form below. */}
          {method === "instapay" && (
            <a
              href={config.instapayShortcut}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackEvent("click_instapay_shortcut", { method: "instapay" })}
              className="mt-4 flex w-full sm:inline-flex sm:w-auto items-center justify-center gap-2 h-12 px-6 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] font-bold transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-secondary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-card)]"
            >
              <ExternalLink size={18} strokeWidth={2} />
              افتح إنستاباي مباشرة
            </a>
          )}
        </div>

        {/* Shared holder — masked */}
        <div className="mb-5">
          <p className="text-xs text-[var(--color-muted)] mb-1.5 uppercase tracking-widest">اسم صاحب الحساب</p>
          <p className="text-base font-bold text-[var(--color-fg)]">{maskHolderName(sharedHolder)}</p>
        </div>

        {/* Shared-number note */}
        <div className="pt-4 border-t border-dashed border-[var(--color-border)]">
          <p className="text-xs text-[var(--color-secondary)] font-bold flex items-center gap-2">
            <Info size={13} strokeWidth={2.5} />
            نفس الرقم شغّال مع محفظة و إنستاباي
          </p>
          <ul className="mt-3 space-y-1.5 text-xs text-[var(--color-muted)] leading-relaxed">
            <li>• <span className="font-bold text-[var(--color-fg)]">محفظة:</span> افتح التطبيق ← تحويل ← رقم محفظة</li>
            <li>• <span className="font-bold text-[var(--color-fg)]">إنستاباي:</span> افتح التطبيق ← تحويل ← ابعت على الرقم</li>
          </ul>
        </div>
      </motion.div>
    </div>
  );
}

function ActionStepsBlock({ isOffline, variant, method, onMethodChange }: { isOffline: boolean; variant: Variant; method: PaymentMethod; onMethodChange: (method: PaymentMethod) => void }) {
  const { openRegister } = useAuthModal();
  const paymentConfirmationWhatsApp =
    `https://wa.me/${config.whatsappNumber}?text=` +
    encodeURIComponent(
      isOffline
        ? "السلام عليكم، حولت مبلغ حجز الورشة الأوفلاين. دي صورة التحويل والرقم المحوّل منه. شكراً."
        : "السلام عليكم، حولت مبلغ الكورس الأون لاين. دي صورة التحويل والرقم المحوّل منه. شكراً."
    );

  type ActionStep = {
    key: string;
    showFor: Variant[];
    icon: typeof Send;
    title: string;
    description: string;
    ctaLabel?: string;
    ctaHref?: string;
    ctaExternal?: boolean;
    /** In-page action instead of a link (rendered as a button). */
    ctaOnClick?: () => void;
    /** Custom body (e.g. a form) rendered full-width under the step header instead of a CTA */
    render?: () => ReactNode;
  };

  const actionSteps: ActionStep[] = [
    {
      key: "upload",
      showFor: ["online"], // replaces the WhatsApp screenshot step for online
      icon: ImageUp,
      title: "ارفع إيصال التحويل",
      description: "بعد ما تحوّل المبلغ، اختار طريقة الدفع وارفع صورة الإيصال هنا وهنراجعه ونفعّل اشتراكك.",
      render: () => <ReceiptUploadForm method={method} onMethodChange={onMethodChange} />,
    },
    {
      key: "whatsapp",
      showFor: ["offline"], // online uses the upload form instead
      icon: Send,
      title: "ابعت سكرين التحويل على واتساب",
      description: isOffline
        ? "بعد تحويل المبلغ، ابعتلنا سكرين لعملية التحويل مع الرقم المحوّل منه، وقلنا إنك بتحجز للورشة الأوفلاين."
        : "بعد ما تحوّل المبلغ، ابعتلنا سكرين لعملية التحويل مع الرقم المحوّل منه على واتساب بتاعنا.",
      ctaLabel: "ابعت على واتساب",
      ctaHref: paymentConfirmationWhatsApp,
      ctaExternal: true,
    },
    {
      key: "account",
      showFor: ["online"], // NOT shown for offline
      icon: UserPlus,
      title: "لسه مش عندك حساب؟ اعمل حساب جديد",
      description: "لو أول مرة معانا، سجّل حساب جديد على المنصة عشان نقدر نفعّل وصولك للكورس بعد تأكيد التحويل.",
      ctaLabel: "إنشاء حساب جديد",
      // Opens the auth modal on the register tab, so the user never leaves /payment.
      ctaOnClick: openRegister,
    },
    {
      key: "help",
      showFor: ["online", "offline"],
      icon: HelpCircle,
      title: "محتاج مساعدة؟",
      description: "لو واجهتك أي مشكلة أو حاجة مش واضحة في الخطوات دي، راسلنا على واتساب وهنساعدك على طول.",
      ctaLabel: "راسلنا على واتساب",
      ctaHref: config.whatsappContact,
      ctaExternal: true,
    },
  ];

  const visibleSteps = actionSteps
    .filter((s) => s.showFor.includes(variant))
    .map((s, i) => ({ ...s, number: `0${i + 1}` })); // renumber sequentially

  const ctaClass =
    "inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-[var(--color-fg)] text-[var(--color-bg)] text-sm font-bold transition-transform duration-200 hover:scale-[1.02]";

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5, delay: 0.4 }}>
      <div className="mb-8">
        <p className="text-sm font-bold uppercase tracking-[0.2em] text-[var(--color-muted)] mb-3">بعد تحويل المبلغ</p>
        <h2 className="text-xl md:text-2xl font-black text-[var(--color-fg)]" style={{ fontFamily: "var(--font-display)" }}>
          {isOffline ? "خطوتين بس وتبقى في الورشة" : "3 خطوات بس وتبقى معانا"}
        </h2>
      </div>

      <div className="space-y-4">
        {visibleSteps.map((step, i) => {
          const Icon = step.icon;
          const CTA = step.render ? null : step.ctaOnClick ? (
            <button type="button" onClick={step.ctaOnClick} className={ctaClass}>
              {step.ctaLabel}
              <ArrowLeft size={16} strokeWidth={2.5} />
            </button>
          ) : !step.ctaHref ? null : step.ctaExternal ? (
            <a href={step.ctaHref} target="_blank" rel="noopener noreferrer" className={ctaClass}>
              {step.ctaLabel}
              <ArrowLeft size={16} strokeWidth={2.5} />
            </a>
          ) : (
            <Link to={step.ctaHref} className={ctaClass}>
              {step.ctaLabel}
              <ArrowLeft size={16} strokeWidth={2.5} />
            </Link>
          );

          return (
            <motion.div
              key={step.key}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.5 + i * 0.1, ease: [0.16, 1, 0.3, 1] }}
              className="relative bg-[var(--color-card)] border border-[var(--color-border)] rounded-2xl md:rounded-3xl p-5 md:p-6"
            >
              <div className="flex items-start gap-4 md:gap-5">
              <span
                className="shrink-0 text-2xl md:text-3xl font-black tabular text-[var(--color-secondary)]"
                style={{ fontFamily: "var(--font-display)" }}
              >
                {step.number}
              </span>

              <span className="shrink-0 grid place-items-center w-11 h-11 md:w-12 md:h-12 rounded-xl bg-[var(--color-secondary)]/10 text-[var(--color-secondary)]">
                <Icon size={20} strokeWidth={1.75} />
              </span>

              <div className="flex-1 min-w-0">
                <h3 className="text-base md:text-lg font-bold text-[var(--color-fg)] mb-1.5" style={{ fontFamily: "var(--font-display)" }}>
                  {step.title}
                </h3>
                <p className={`text-sm text-[var(--color-muted)] leading-relaxed ${CTA ? "mb-4" : ""}`}>{step.description}</p>
                {CTA}
              </div>
              </div>

              {/* Custom body spans the full card width so the form isn't squeezed beside the number/icon on mobile */}
              {step.render && (
                <div className="mt-5 pt-5 border-t border-dashed border-[var(--color-border)]">{step.render()}</div>
              )}
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
}

type DiscountPricing = {
  code: string;
  original_amount: number;
  discount_amount: number;
  final_amount: number;
  currency: string;
};

/**
 * Direct receipt upload — step 01 of the online variant (restored from before commit 6ceb6ab).
 * Posts to /payments for admin review. Rendered inside its ActionStepsBlock card, so no card chrome here.
 */
function ReceiptUploadForm({ method, onMethodChange: setMethod }: { method: PaymentMethod; onMethodChange: (method: PaymentMethod) => void }) {
  const [searchParams] = useSearchParams();
  const { courses } = useCourses();
  const { user } = useAuth();
  const { openLogin } = useAuthModal();
  const fieldId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [senderPhone, setSenderPhone] = useState("");
  const [reference, setReference] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  // Snapshot taken at submit time: the form clears `reference` right after a successful submit.
  const [submittedPayment, setSubmittedPayment] = useState<PaymentSuccessPaymentData | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [pricing, setPricing] = useState<DiscountPricing | null>(null);
  const [couponError, setCouponError] = useState("");
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  const requestedCourseId = searchParams.get("course");
  const selectedCourse = courses.find((course) => course.id === requestedCourseId) ?? courses[0];

  async function applyCoupon() {
    if (!user) return openLogin();
    const token = getStudentToken();
    if (!token) return openLogin();
    if (!selectedCourse || !couponCode.trim()) return;
    setApplyingCoupon(true);
    setCouponError("");
    try {
      const response = await apiRequest<DiscountPricing>("/discount-codes/validate", {
        method: "POST",
        token,
        body: JSON.stringify({ code: couponCode.trim(), course_id: Number(selectedCourse.id) }),
      });
      setPricing(response);
      setCouponCode(response.code);
    } catch (requestError) {
      setPricing(null);
      setCouponError(friendlyApiError(requestError));
    } finally {
      setApplyingCoupon(false);
    }
  }

  function handleReceiptChange(file: File | null) {
    setReceipt(file);
    setReceiptPreview("");

    if (file?.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = () => setReceiptPreview(String(reader.result ?? ""));
      reader.readAsDataURL(file);
    }
  }

  function clearReceipt() {
    setReceipt(null);
    setReceiptPreview("");
    if (fileInputRef.current) fileInputRef.current.value = ""; // allow picking the same file again
  }

  async function submitPayment(event: React.FormEvent) {
    event.preventDefault();
    if (!method) {
      setError("اختر طريقة الدفع");
      setSubmitting(false);
      return;
    }
    if (!senderPhone.trim() || !receipt) {
      setError("كمّل رقم الهاتف وصورة الإيصال");
      return;
    }
    if (!user) {
      openLogin();
      return;
    }
    const token = getStudentToken();
    if (!token) {
      openLogin();
      return;
    }
    if (!selectedCourse) {
      setError("تعذر تحميل بيانات الكورس. حدّث الصفحة وحاول مرة أخرى.");
      return;
    }
    setSubmitting(true);
    setError("");
    const form = new FormData();
    form.append("course_id", selectedCourse.id);
    form.append("method", method);
    if (pricing?.code) form.append("coupon_code", pricing.code);
    if (senderPhone) form.append("sender_phone", senderPhone);
    if (reference) form.append("transaction_reference", reference);
    if (receipt) form.append("receipt", receipt);
    try {
      await apiRequest("/payments", { method: "POST", token, body: form });
      const finalAmount = pricing?.final_amount ?? selectedCourse.discountedPrice ?? selectedCourse.price ?? 0;
      trackEvent("submit_payment", { method, amount: finalAmount, currency: "EGP", has_coupon: Boolean(pricing?.code) });
      setSubmittedPayment({
        methodLabel: METHOD_LABELS[method] ?? method,
        finalAmount,
        senderPhone: senderPhone.trim(),
        reference: reference.trim() || undefined,
        couponCode: pricing?.code || undefined,
      });
      setShowSuccessModal(true);
      setReference("");
      clearReceipt();
    } catch (requestError) {
      setError(friendlyApiError(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  const methodOptions = [
    { value: "vodafone_cash" as const, label: "فودافون كاش" },
    { value: "instapay" as const, label: "إنستاباي" },
  ];
  const isFormValid = Boolean(method && senderPhone.trim() && receipt);
  const labelClass = "block mb-1.5 text-sm font-bold text-[var(--color-fg)]";
  const inputClass = "w-full h-11 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]";

  return (
    <form onSubmit={submitPayment} noValidate className="space-y-4 text-start">
      {/* Payment method — required, no default */}
      <div>
        <span id={`${fieldId}-method`} className={labelClass}>طريقة الدفع <span className="text-red-500">*</span></span>
        <div role="radiogroup" aria-labelledby={`${fieldId}-method`} className="grid grid-cols-2 gap-2">
          {methodOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={method === option.value}
              onClick={() => {
                if (method !== option.value) trackEvent("select_payment_method", { method: option.value });
                setMethod(option.value);
                setError("");
              }}
              className={`h-11 rounded-lg border text-sm font-bold transition-colors ${
                method === option.value
                  ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-primary)]"
                  : "border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-fg)] hover:border-[var(--color-fg)]"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {/* Coupon */}
      <div>
        <label htmlFor={`${fieldId}-coupon`} className={labelClass}>كود الخصم (اختياري)</label>
        <div className="flex gap-2">
          <input id={`${fieldId}-coupon`} value={couponCode} onChange={(event) => { setCouponCode(event.target.value.toUpperCase()); setPricing(null); setCouponError(""); }} placeholder="مثال: SAVE20" dir="ltr" className="h-11 min-w-0 flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 uppercase" />
          <button type="button" onClick={() => void applyCoupon()} disabled={applyingCoupon || !couponCode.trim()} className="h-11 shrink-0 rounded-lg bg-[var(--color-fg)] px-5 text-sm font-bold text-[var(--color-bg)] disabled:opacity-50">{applyingCoupon ? "جاري..." : "تطبيق"}</button>
        </div>
        {couponError && <p className="mt-2 text-xs font-bold text-red-500">{couponError}</p>}
        {pricing && (
          <div className="mt-3 space-y-1 rounded-lg border border-dashed border-[var(--color-border)] p-3 text-sm">
            <div className="flex justify-between text-[var(--color-muted)]"><span>السعر الأصلي</span><span>{pricing.original_amount.toLocaleString("ar-EG")} ج.م</span></div>
            <div className="flex justify-between text-green-600"><span>قيمة الخصم</span><span>- {pricing.discount_amount.toLocaleString("ar-EG")} ج.م</span></div>
            <div className="flex justify-between font-black"><span>المبلغ المطلوب تحويله</span><span>{pricing.final_amount.toLocaleString("ar-EG")} ج.م</span></div>
          </div>
        )}
      </div>

      {/* Sender phone */}
      <div>
        <label htmlFor={`${fieldId}-phone`} className={labelClass}>رقم الهاتف المحوّل منه <span className="text-red-500">*</span></label>
        <input id={`${fieldId}-phone`} type="tel" dir="ltr" value={senderPhone} onChange={(event) => setSenderPhone(event.target.value)} placeholder="01xxxxxxxxx" className={`${inputClass} text-end`} />
      </div>

      {/* Transaction reference */}
      <div>
        <label htmlFor={`${fieldId}-ref`} className={labelClass}>رقم العملية (اختياري)</label>
        <input id={`${fieldId}-ref`} value={reference} onChange={(event) => setReference(event.target.value)} placeholder="من رسالة التأكيد" className={inputClass} />
      </div>

      {/* Receipt */}
      <div>
        <label htmlFor={`${fieldId}-receipt`} className={labelClass}>صورة الإيصال <span className="text-red-500">*</span></label>
        <label htmlFor={`${fieldId}-receipt`} className="block cursor-pointer rounded-xl border-2 border-dashed border-[var(--color-border)] bg-[var(--color-bg)] p-5 text-center transition-colors hover:border-[var(--color-primary)]">
          <input
            id={`${fieldId}-receipt`}
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={(event) => handleReceiptChange(event.target.files?.[0] ?? null)}
            className="sr-only"
          />
          <span className={`grid items-center gap-4 ${receiptPreview ? "sm:grid-cols-[1fr_160px]" : ""}`}>
            <span className="flex min-w-0 flex-col items-center gap-2">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
                <ImageUp size={22} strokeWidth={2} />
              </span>
              <span className="font-bold text-[var(--color-fg)]">
                {receipt ? "تم اختيار الإيصال" : "اختيار صورة إيصال الدفع"}
              </span>
              <span className="max-w-full truncate text-xs text-[var(--color-muted)]">
                {receipt ? receipt.name : "صورة أو ملف PDF"}
              </span>
            </span>
            {receiptPreview && (
              <img
                src={receiptPreview}
                alt="معاينة إيصال الدفع"
                className="h-36 w-full rounded-lg border border-[var(--color-border)] bg-white object-contain"
              />
            )}
          </span>
        </label>
        {receipt && (
          <button
            type="button"
            onClick={clearReceipt}
            className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--color-border)] px-4 text-xs font-bold text-[var(--color-muted)] transition-colors hover:border-red-500 hover:text-red-500"
          >
            <X size={14} strokeWidth={2.25} />
            حذف الصورة
          </button>
        )}
      </div>

      {error && <p role="alert" className="text-sm font-bold text-red-500">{error}</p>}
      <button type="submit" disabled={!isFormValid || submitting} className="w-full h-12 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] font-bold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:opacity-50">
        {!user ? "سجّل الدخول لإرسال الإيصال" : submitting ? "جاري الإرسال..." : "إرسال الإيصال للمراجعة"}
      </button>
      {!isFormValid && !submitting && (
        <p className="-mt-2 text-xs text-center text-[var(--color-muted)]">
          كمّل الحقول المطلوبة (<span className="text-red-500">*</span>) عشان تقدر ترسل.
        </p>
      )}
      {submittedPayment && (
        <PaymentSuccessModal
          open={showSuccessModal}
          onClose={() => setShowSuccessModal(false)}
          userData={{
            name: user?.name ?? "",
            phone: user?.phone ?? "",
            email: user?.email ?? "",
          }}
          paymentData={submittedPayment}
        />
      )}
    </form>
  );
}

function OfflineWorkshopEmptyState() {
  return (
    <main className="flex-1 px-5 py-12 md:py-16 flex items-center justify-center">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="mx-auto max-w-md text-center"
      >
        <span className="mx-auto mb-6 grid place-items-center w-20 h-20 rounded-full bg-[var(--color-card)] border border-[var(--color-border)] text-[var(--color-muted)]">
          <CalendarX size={36} strokeWidth={1.75} />
        </span>
        <h1 className="text-2xl md:text-3xl font-black text-[var(--color-fg)] mb-3" style={{ fontFamily: "var(--font-display)" }}>
          {offlineCourseContent.notScheduled.headline}
        </h1>
        <p className="text-[var(--color-muted)] mb-8">{offlineCourseContent.notScheduled.description}</p>
        <a
          href={config.whatsappChannel}
          onClick={() => trackEvent("join_whatsapp_channel", { location: "offline_payment" })}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 h-12 px-8 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] font-bold transition-opacity hover:opacity-90"
        >
          <MessageCircle size={18} strokeWidth={2} />
          {offlineCourseContent.notScheduled.ctaLabel}
        </a>
      </motion.div>
    </main>
  );
}

export default function Payment() {
  const [searchParams] = useSearchParams();
  const variant: Variant = searchParams.get("type") === "offline" ? "offline" : "online";
  const isOffline = variant === "offline";
  const { courses } = useCourses();
  const requestedCourseId = searchParams.get("course");
  const selectedCourse = courses.find((c) => c.id === requestedCourseId) ?? courses[0];
  const subscription = useSubscriptionStatus(selectedCourse?.slug);
  // Offline workshop bookings are a separate product: never blocked, never wait on the check.
  const isCheckingSubscription = !isOffline && !subscription.ready;
  const isAlreadySubscribed = !isOffline && subscription.isSubscribed;
  // No workshop scheduled: show the empty state instead of placeholder workshop details.
  const isOfflineUnavailable = isOffline && !config.offlineWorkshopActive;
  // Lives here (not in the upload form) so the InstaPay shortcut in the account card can follow it.
  const [method, setMethod] = useState<PaymentMethod>("");
  // Once per variant: the ref survives StrictMode's dev double-run, and ?type=offline ↔ online counts again.
  const trackedVariant = useRef<Variant | null>(null);
  useEffect(() => {
    if (trackedVariant.current === variant) return;
    trackedVariant.current = variant;
    trackEvent("view_payment_page", { variant });
  }, [variant]);

  return (
    <div className="min-h-screen bg-[var(--color-bg)] flex flex-col" dir="rtl">

      <header className="sticky top-0 z-50 backdrop-blur-md bg-[var(--color-bg)]/85 border-b border-[var(--color-border)]">
        <div className="max-w-4xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="flex items-center gap-2 text-sm font-medium text-[var(--color-muted)] hover:text-[var(--color-fg)] transition-colors"
          >
            <ArrowRight size={16} strokeWidth={2} />
            <span>الرجوع</span>
          </Link>
          <Link to="/" className="flex items-center gap-2 font-bold text-lg" style={{ fontFamily: "var(--font-display)" }}>
            <span className="grid place-items-center w-8 h-8 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)]">
              <Camera size={16} strokeWidth={1.75} />
            </span>
            <span>{config.brandName}</span>
          </Link>
        </div>
      </header>

      {isOfflineUnavailable ? (
        <OfflineWorkshopEmptyState />
      ) : isCheckingSubscription ? (
        <main className="flex-1 px-5 py-12 md:py-16 flex items-center justify-center">
          <Loader2 size={28} className="animate-spin text-[var(--color-muted)]" aria-label="جاري التحميل" />
        </main>
      ) : isAlreadySubscribed ? (
        <main className="flex-1 px-5 py-12 md:py-16 flex items-center justify-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto max-w-md text-center"
          >
            <span className="mx-auto mb-6 grid place-items-center w-20 h-20 rounded-full bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
              <CheckCircle2 size={40} strokeWidth={2} />
            </span>
            <h1 className="text-2xl md:text-3xl font-black text-[var(--color-fg)] mb-3" style={{ fontFamily: "var(--font-display)" }}>
              أنت مشترك في الكورس بالفعل
            </h1>
            <p className="text-[var(--color-muted)] mb-8">ادخل الأكاديمية علشان تبدأ المشاهدة</p>
            <Link
              to="/dashboard"
              className="inline-flex items-center justify-center gap-2 h-12 px-8 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] font-bold transition-opacity hover:opacity-90"
            >
              افتح لوحة الطالب
              <ArrowLeft size={18} strokeWidth={2.5} />
            </Link>
          </motion.div>
        </main>
      ) : (
      <main className="flex-1 px-5 py-12 md:py-16">
        <div className="mx-auto max-w-6xl">

          {/* Page heading — spans full width above the grid */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="text-center mb-10 md:mb-12"
          >
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-[var(--color-muted)] mb-3">
              {isOffline ? "حجز ورشة أوفلاين" : "اشتراك الكورس الأون لاين"}
            </p>
            <h1 className="text-3xl md:text-5xl font-black text-[var(--color-fg)]" style={{ fontFamily: "var(--font-display)" }}>
              {isOffline ? "تفاصيل الحجز" : "اختار طريقة الدفع"}
            </h1>
          </motion.div>

          {/* Split grid — 30/65 with 5% gap. In RTL the first child (aside) sits on the right. */}
          <div className="grid grid-cols-1 lg:grid-cols-[30%_65%] gap-8 lg:gap-x-[5%] lg:gap-y-0">

            {/* Combined price + features/details, sticky on desktop (top-24 clears the 64px header) */}
            <aside className="lg:sticky lg:top-24 lg:self-start">
              <CombinedSummaryCard isOffline={isOffline} course={selectedCourse} />
            </aside>

            {/* Payment methods + action steps */}
            <div className="min-w-0 space-y-10">
              <PaymentMethodsBlock method={method} />
              <ActionStepsBlock isOffline={isOffline} variant={variant} method={method} onMethodChange={setMethod} />
            </div>

          </div>
        </div>
      </main>
      )}
    </div>
  );
}
