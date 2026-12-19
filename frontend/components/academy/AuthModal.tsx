import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { AlertCircle, X } from "lucide-react";
import { PhoneInput, isValidPhoneInput, phoneForSubmit, DEFAULT_COUNTRY } from "@/components/academy/PhoneInput";
import { PasswordInput } from "@/components/academy/PasswordInput";
import { RegisterForm, type LoginPrefill } from "@/components/academy/RegisterForm";
import { RegistrationOtpForm, resendForUnverifiedLogin } from "@/components/academy/RegistrationOtpForm";
import { getPendingVerificationEmail, useAuth, type LoginResult } from "@/lib/auth-context";

export type AuthMode = "login" | "register";

const LOGIN_ERROR_MESSAGES: Partial<Record<LoginResult, string>> = {
  invalid: "رقم الموبايل أو كلمة السر غير صحيحة.",
  admin_account: "هذا حساب أدمن. استخدم صفحة دخول الأدمن.",
  suspended: "الحساب موقوف. تواصل مع الإدارة.",
  error: "تعذر الاتصال بالسيرفر. حاول مرة تانية.",
};

const TABS: { value: AuthMode; label: string }[] = [
  { value: "login", label: "تسجيل الدخول" },
  { value: "register", label: "إنشاء حساب جديد" },
];

function LoginForm({
  onSuccess,
  onNavigateAway,
  onUnverified,
  prefill,
}: {
  /** From a duplicate-account error on the register tab. */
  prefill?: LoginPrefill | null;
  onSuccess: () => void;
  onNavigateAway: () => void;
  /** Correct credentials but the email was never verified: a fresh code was requested; show the OTP step. */
  onUnverified: (email: string, message: string) => void;
}) {
  const { login, resendRegistrationOtp } = useAuth();
  const [phone, setPhone] = useState(prefill?.phone ?? "");
  const [loginCountry, setLoginCountry] = useState(prefill?.country ?? DEFAULT_COUNTRY);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(prefill?.notice ?? "");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    if (!isValidPhoneInput(phone, loginCountry)) {
      setError("رقم الموبايل غير صحيح. تأكد من كود الدولة وعدد الأرقام.");
      return;
    }
    setSubmitting(true);
    const result = await login(phoneForSubmit(phone, loginCountry), password);
    if (result.status === "email_not_verified" && result.email) {
      const message = await resendForUnverifiedLogin(resendRegistrationOtp, result.email);
      setSubmitting(false);
      onUnverified(result.email, message);
      return;
    }
    setSubmitting(false);
    if (result.status === "ok") {
      onSuccess();
    } else {
      setError(LOGIN_ERROR_MESSAGES[result.status] ?? "حصل خطأ، حاول تاني.");
    }
  }

  return (
    <>
      <p className="text-sm text-[var(--color-muted)] mb-4">سجّل دخولك برقم الموبايل وكلمة السر</p>
      {notice && <p role="status" className="mb-3 rounded-xl bg-[var(--color-primary)]/10 px-3 py-2.5 text-sm text-[var(--color-fg)]">{notice}</p>}
      <form onSubmit={handleSubmit} noValidate className="space-y-3">
        <div>
          <PhoneInput value={phone} onChange={(value) => { setPhone(value); setError(""); }} country={loginCountry} onCountryChange={setLoginCountry} invalid={Boolean(error) && !isValidPhoneInput(phone, loginCountry)} autoFocus={!prefill?.phone} className="h-11 rounded-lg" inputBackgroundClassName="bg-[var(--color-bg)]" />
          <p className="mt-1 text-sm text-[var(--color-muted)]">رقم الموبايل بدون الصفر الأول</p>
        </div>
        <PasswordInput value={password} onChange={setPassword} autoComplete="current-password" autoFocus={Boolean(prefill?.phone)} className="h-11 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-4 text-[var(--color-fg)]" />
        <div className="flex justify-end">
          <Link
            to="/forgot-password"
            onClick={onNavigateAway}
            className="tap-link text-sm font-bold text-[var(--color-primary)] hover:underline"
          >
            نسيت كلمة السر؟
          </Link>
        </div>
        {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"><AlertCircle className="mt-0.5 shrink-0" size={17} /><span>{error}</span></div>}
        <button
          type="submit"
          disabled={submitting}
          className="w-full h-11 rounded-lg bg-[var(--color-primary)] text-[var(--color-on-primary)] font-bold hover:opacity-90 transition-opacity"
        >
          {submitting ? "جاري الدخول..." : "دخول"}
        </button>
      </form>
    </>
  );
}

/**
 * Login + register (+ OTP) in one modal. On success it just closes, so the user stays on the
 * page they were on (e.g. /payment, with its form state intact).
 */
export function AuthModal({
  open,
  onClose,
  initialMode = "login",
  initialLoginPrefill = null,
}: {
  open: boolean;
  onClose: () => void;
  initialMode?: AuthMode;
  /** e.g. from /academy/subscribe's register form after a duplicate-account error. */
  initialLoginPrefill?: LoginPrefill | null;
}) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [loginPrefill, setLoginPrefill] = useState<LoginPrefill | null>(initialLoginPrefill);
  // Kept across close/reopen (and, via localStorage, across reloads) until verified or "رجوع": the
  // account already exists at this point, so losing it would make a second register attempt fail with
  // "email already registered".
  const [pendingEmail, setPendingEmail] = useState(() => getPendingVerificationEmail() ?? "");
  const [otpMessage, setOtpMessage] = useState("");
  // Which tab led to the OTP step, so "رجوع" goes back there.
  const [otpOrigin, setOtpOrigin] = useState<AuthMode>("register");
  // Bumped on close so the login/register forms start empty next time.
  const [formKey, setFormKey] = useState(0);
  const inOtpStep = Boolean(pendingEmail);

  // Each time the modal opens, start on the requested tab (unless an OTP step is in progress).
  useEffect(() => {
    if (!open) return;
    // localStorage is the source of truth: the verification may have been finished (or cancelled)
    // on another page, e.g. /subscribe, while this modal was closed.
    const stored = getPendingVerificationEmail() ?? "";
    if (stored !== pendingEmail) {
      setPendingEmail(stored);
      setOtpMessage("");
    }
    if (!stored) setMode(initialMode);
    setLoginPrefill(initialLoginPrefill);
    setFormKey((key) => key + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialMode, initialLoginPrefill]);

  // Register tab → "تسجيل الدخول" on a duplicate email/phone.
  function switchToLogin(prefill: LoginPrefill) {
    setLoginPrefill(prefill);
    setMode("login");
    setFormKey((key) => key + 1);
  }

  function close() {
    onClose();
    setFormKey((key) => key + 1);
  }

  function handleVerified() {
    setPendingEmail("");
    setOtpMessage("");
    close();
  }

  // "رجوع" (Option A): no request is sent; the OTP form already cleared the stored pending email.
  // A fresh form on the tab the student came from.
  function leaveOtpStep() {
    setPendingEmail("");
    setOtpMessage("");
    setMode(otpOrigin);
    setFormKey((key) => key + 1);
  }

  // Escape to close
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={close}
          className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm flex items-start sm:items-center justify-center p-4 overflow-y-auto"
          dir="rtl"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={mode === "login" ? "تسجيل الدخول" : "إنشاء حساب جديد"}
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="relative my-6 w-full max-w-md bg-[var(--color-card)] border border-[var(--color-border)] rounded-2xl p-6 shadow-2xl"
          >
            <button
              type="button"
              onClick={close}
              aria-label="إغلاق"
              className="absolute top-2 end-2 grid place-items-center w-10 h-10 rounded-full text-[var(--color-muted)] hover:text-[var(--color-fg)] hover:bg-[var(--color-subtle)] transition-colors"
            >
              <X size={18} />
            </button>

            {inOtpStep ? (
              <div className="pt-4">
                <RegistrationOtpForm
                  email={pendingEmail}
                  initialMessage={otpMessage}
                  onVerified={handleVerified}
                  onBack={leaveOtpStep}
                />
              </div>
            ) : (
              <>
                <div role="tablist" className="me-10 mb-5 grid grid-cols-2 gap-1 rounded-full bg-[var(--color-subtle)] p-1">
                  {TABS.map((tab) => (
                    <button
                      key={tab.value}
                      type="button"
                      role="tab"
                      aria-selected={mode === tab.value}
                      onClick={() => { setMode(tab.value); setLoginPrefill(null); }}
                      className={`h-10 rounded-full text-sm font-bold transition-colors ${
                        mode === tab.value
                          ? "bg-[var(--color-fg)] text-[var(--color-bg)]"
                          : "text-[var(--color-muted)] hover:text-[var(--color-fg)]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {mode === "login" ? (
                  <LoginForm
                    key={`login-${formKey}`}
                    prefill={loginPrefill}
                    onSuccess={close}
                    onNavigateAway={close}
                    onUnverified={(email, message) => {
                      setOtpOrigin("login");
                      setPendingEmail(email);
                      setOtpMessage(message);
                    }}
                  />
                ) : (
                  <RegisterForm
                    key={`register-${formKey}`}
                    autoFocus
                    fieldBackgroundClassName="bg-[var(--color-bg)]"
                    onSwitchToLogin={switchToLogin}
                    onRegistered={(email, message) => {
                      // The backend always requires email verification before it issues a session
                      // (with EMAIL_OTP_ENABLED=false, local only, the code is fixed), so the OTP step
                      // always follows registration.
                      setOtpOrigin("register");
                      setPendingEmail(email);
                      setOtpMessage(message);
                    }}
                  />
                )}
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
