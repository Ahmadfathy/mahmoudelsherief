import { useEffect, useState } from "react";
import { AlertCircle, ArrowRight, MailCheck, RotateCw } from "lucide-react";
import { ApiError, friendlyApiError } from "@/lib/api";
import { digitsOnly } from "@/lib/digits";
import { setPendingVerificationEmail, useAuth } from "@/lib/auth-context";

/**
 * After a login is refused with "email_not_verified": send a fresh code and return the message to show
 * above the OTP input. A failed resend (e.g. 429) doesn't block the step: the last code may still work.
 */
export async function resendForUnverifiedLogin(resend: (email: string) => Promise<string>, email: string) {
  try {
    await resend(email);
    return "البريد لم يتم تفعيله بعد. أرسلنا كود جديد — اكتبه هنا لتفعيل الحساب.";
  } catch {
    return "البريد لم يتم تفعيله بعد. اكتب آخر كود وصلك، أو اضغط «إعادة إرسال الكود» بعد قليل.";
  }
}

/** Same as the backend's EmailOtpService::RESEND_COOLDOWN_SECONDS. */
const RESEND_COOLDOWN_SECONDS = 60;
const OTP_LENGTH = 5;

type RegistrationOtpFormProps = {
  email: string;
  initialMessage?: string;
  courseId?: string;
  onVerified: () => void;
  /** "رجوع": the parent drops the OTP step and shows a fresh form. No request is sent. */
  onBack: () => void;
};

export function RegistrationOtpForm({ email, initialMessage, courseId, onVerified, onBack }: RegistrationOtpFormProps) {
  const { verifyRegistration, resendRegistrationOtp } = useAuth();
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState(initialMessage ?? "");
  // One flag for both requests, so a verify and a resend can never be in flight at the same time.
  const [busy, setBusy] = useState<null | "verify" | "resend">(null);
  const [pasteNotice, setPasteNotice] = useState("");
  // Resend countdown, kept as a deadline so a throttled background tab still ends on time.
  // A message on mount means a code was just sent (after register / an unverified login), so the
  // countdown starts right away instead of letting the first click run into the server's cooldown.
  const [cooldownUntil, setCooldownUntil] = useState(() => (initialMessage ? Date.now() + RESEND_COOLDOWN_SECONDS * 1000 : 0));
  const [now, setNow] = useState(() => Date.now());
  const secondsLeft = Math.max(0, Math.ceil((cooldownUntil - now) / 1000));

  useEffect(() => {
    if (cooldownUntil <= Date.now()) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= cooldownUntil) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownUntil]);

  useEffect(() => {
    if (!pasteNotice) return;
    const timer = window.setTimeout(() => setPasteNotice(""), 2000);
    return () => window.clearTimeout(timer);
  }, [pasteNotice]);

  function startCooldown(seconds: number) {
    const current = Date.now();
    setNow(current);
    setCooldownUntil(current + seconds * 1000);
  }

  function handlePaste(event: React.ClipboardEvent<HTMLInputElement>) {
    // Handled here because maxLength would otherwise cut the raw text silently (spaces/dashes included).
    event.preventDefault();
    const digits = digitsOnly(event.clipboardData.getData("text"));
    setOtp(digits.slice(0, OTP_LENGTH));
    setError("");
    setPasteNotice(digits.length > OTP_LENGTH ? "تم الاحتفاظ بأول 5 أرقام فقط." : "");
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!/^\d{5}$/.test(otp)) {
      setError("اكتب كود التحقق المكوّن من 5 أرقام.");
      return;
    }
    if (busy) return;
    setBusy("verify");
    try {
      await verifyRegistration(email, otp, courseId);
      onVerified();
    } catch (requestError) {
      setError(friendlyApiError(requestError, "تعذر التحقق من الكود."));
    } finally {
      setBusy(null);
    }
  }

  function back() {
    // Explicit cancel: forget the pending verification so it isn't restored on the next visit.
    // The account itself stays (unverified); logging in with it later brings the OTP step back.
    setPendingVerificationEmail(null);
    onBack();
  }

  async function resend() {
    if (busy || secondsLeft > 0) return;
    setError("");
    setMessage("");
    setBusy("resend");
    try {
      setMessage(await resendRegistrationOtp(email));
      startCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (requestError) {
      setError(friendlyApiError(requestError, "تعذر إعادة إرسال الكود."));
      // Server-side cooldown (e.g. a code sent from another tab): follow its remaining seconds.
      if (requestError instanceof ApiError && requestError.code === "otp_cooldown") {
        const retryAfter = Number(requestError.payload?.retry_after);
        startCooldown(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : RESEND_COOLDOWN_SECONDS);
      }
    } finally {
      setBusy(null);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5 text-center">
      <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[var(--color-primary)]/10 text-[var(--color-primary)]"><MailCheck size={30} /></span>
      <div><h2 className="text-2xl font-black">تأكيد البريد الإلكتروني</h2><p className="mt-2 text-sm leading-6 text-[var(--color-muted)]">أدخل الكود المرسل إلى</p><p className="font-bold" dir="ltr">{email}</p></div>
      {message && <p className="rounded-xl bg-green-500/10 px-4 py-3 text-sm text-green-700">{message}</p>}
      <input
        value={otp}
        onChange={(event) => { setOtp(digitsOnly(event.target.value).slice(0, OTP_LENGTH)); setError(""); }}
        onPaste={handlePaste}
        onKeyDown={() => setPasteNotice("")}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={OTP_LENGTH}
        autoFocus
        aria-label="كود التحقق"
        dir="ltr"
        className="h-16 w-full rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] text-center text-3xl font-black tracking-[0.6em] outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
        placeholder="-----"
        aria-describedby={pasteNotice ? "otp-paste-notice" : undefined}
      />
      {pasteNotice && <p id="otp-paste-notice" aria-live="polite" className="-mt-3 text-xs text-[var(--color-muted)]">{pasteNotice}</p>}
      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-right text-sm text-red-700"><AlertCircle className="mt-0.5 shrink-0" size={17} /><span>{error}</span></div>}
      <button type="submit" disabled={busy !== null} className="h-12 w-full rounded-full bg-[var(--color-primary)] font-bold text-[var(--color-on-primary)] disabled:opacity-50">{busy === "verify" ? "جاري التحقق..." : "تأكيد وإنشاء الحساب"}</button>
      <div className="flex items-center justify-between text-sm">
        <button type="button" onClick={back} disabled={busy !== null} className="inline-flex items-center gap-1.5 text-[var(--color-muted)] hover:text-[var(--color-fg)] hover:underline"><ArrowRight size={14} />رجوع</button>
        <button type="button" onClick={() => void resend()} disabled={busy !== null || secondsLeft > 0} className="inline-flex items-center gap-1.5 font-bold text-[var(--color-primary)] disabled:opacity-50"><RotateCw size={14} />{busy === "resend" ? "جاري الإرسال..." : secondsLeft > 0 ? `إعادة إرسال (${secondsLeft})` : "إعادة إرسال الكود"}</button>
      </div>
    </form>
  );
}
