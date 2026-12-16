import { useState } from "react";
import { AlertCircle, ArrowRight, MailCheck, RotateCw } from "lucide-react";
import { friendlyApiError } from "@/lib/api";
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
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!/^\d{5}$/.test(otp)) {
      setError("اكتب كود التحقق المكوّن من 5 أرقام.");
      return;
    }
    setSubmitting(true);
    try {
      await verifyRegistration(email, otp, courseId);
      onVerified();
    } catch (requestError) {
      setError(friendlyApiError(requestError, "تعذر التحقق من الكود."));
    } finally {
      setSubmitting(false);
    }
  }

  function back() {
    // Explicit cancel: forget the pending verification so it isn't restored on the next visit.
    // The account itself stays (unverified); logging in with it later brings the OTP step back.
    setPendingVerificationEmail(null);
    onBack();
  }

  async function resend() {
    setError("");
    setMessage("");
    setResending(true);
    try {
      setMessage(await resendRegistrationOtp(email));
    } catch (requestError) {
      setError(friendlyApiError(requestError, "تعذر إعادة إرسال الكود."));
    } finally {
      setResending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5 text-center">
      <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[var(--color-primary)]/10 text-[var(--color-primary)]"><MailCheck size={30} /></span>
      <div><h2 className="text-2xl font-black">تأكيد البريد الإلكتروني</h2><p className="mt-2 text-sm leading-6 text-[var(--color-muted)]">أدخل الكود المرسل إلى</p><p className="font-bold" dir="ltr">{email}</p></div>
      {message && <p className="rounded-xl bg-green-500/10 px-4 py-3 text-sm text-green-700">{message}</p>}
      <input
        value={otp}
        onChange={(event) => { setOtp(event.target.value.replace(/\D/g, "").slice(0, 5)); setError(""); }}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={5}
        autoFocus
        aria-label="كود التحقق"
        dir="ltr"
        className="h-16 w-full rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] text-center text-3xl font-black tracking-[0.6em] outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
        placeholder="-----"
      />
      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-right text-sm text-red-700"><AlertCircle className="mt-0.5 shrink-0" size={17} /><span>{error}</span></div>}
      <button type="submit" disabled={submitting} className="h-12 w-full rounded-full bg-[var(--color-primary)] font-bold text-[var(--color-on-primary)] disabled:opacity-50">{submitting ? "جاري التحقق..." : "تأكيد وإنشاء الحساب"}</button>
      <div className="flex items-center justify-between text-sm">
        <button type="button" onClick={back} className="inline-flex items-center gap-1.5 text-[var(--color-muted)] hover:text-[var(--color-fg)] hover:underline"><ArrowRight size={14} />رجوع</button>
        <button type="button" onClick={() => void resend()} disabled={resending} className="inline-flex items-center gap-1.5 font-bold text-[var(--color-primary)] disabled:opacity-50"><RotateCw size={14} />{resending ? "جاري الإرسال..." : "إعادة إرسال الكود"}</button>
      </div>
    </form>
  );
}
