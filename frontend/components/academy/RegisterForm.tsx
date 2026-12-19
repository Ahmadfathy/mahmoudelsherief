import { useState } from "react";
import { AlertCircle } from "lucide-react";
import { PhoneInput, isValidPhoneInput, phoneForSubmit, DEFAULT_COUNTRY, type Country } from "@/components/academy/PhoneInput";
import { PasswordInput } from "@/components/academy/PasswordInput";
import { useAuth } from "@/lib/auth-context";
import { ApiError, friendlyApiError } from "@/lib/api";

type RegisterField = "name" | "email" | "phone" | "password";

export type DuplicateField = "email" | "phone";

/** What the login form should start with after "تسجيل الدخول" on a duplicate-account error. */
export type LoginPrefill = { phone?: string; country?: Country; notice: string };

export const DUPLICATE_MESSAGES: Record<DuplicateField, string> = {
  email: "البريد الإلكتروني مسجل بالفعل. سجّل دخولك بدلاً من ذلك.",
  phone: "رقم الموبايل مسجل بالفعل.",
};

/**
 * Which identity field the backend rejected as already registered (422 `unique`), if any.
 * Phone wins when both are taken: it's what login asks for, so it can be prefilled.
 */
export function duplicateAccountField(error: unknown): DuplicateField | null {
  if (!(error instanceof ApiError) || error.status !== 422) return null;
  const taken = (field: DuplicateField) => (error.errors?.[field] ?? []).some((message) => message.includes("مسجل بالفعل"));
  if (taken("phone")) return "phone";
  if (taken("email")) return "email";
  return null;
}

/** Login has no email field, so an email duplicate only gets a hint; a phone duplicate is prefilled. */
export function loginPrefillFor(field: DuplicateField, phone: string, country: Country): LoginPrefill {
  return field === "phone"
    ? { phone, country, notice: "رقم الموبايل ده مسجل بالفعل. اكتب كلمة السر لتسجيل الدخول." }
    : { notice: "البريد ده مسجل بالفعل. سجّل دخولك برقم الموبايل وكلمة السر الخاصين بالحساب." };
}

type RegisterFormProps = {
  /** Called after the account is created; the caller shows the OTP step for `email`. */
  onRegistered: (email: string, message: string) => void;
  /** Input background: the page uses the card color, the modal (already on a card) uses the page bg. */
  fieldBackgroundClassName?: string;
  autoFocus?: boolean;
  /** Shows a "تسجيل الدخول" button when the email/phone is already registered. */
  onSwitchToLogin?: (prefill: LoginPrefill) => void;
};

/** Registration form shared by the /academy/subscribe page and the auth modal. */
export function RegisterForm({ onRegistered, fieldBackgroundClassName = "bg-[var(--color-card)]", autoFocus, onSwitchToLogin }: RegisterFormProps) {
  const { register } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState(DEFAULT_COUNTRY);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [errorField, setErrorField] = useState<RegisterField | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [duplicate, setDuplicate] = useState<DuplicateField | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setErrorField(null);
    setDuplicate(null);

    const showValidationError = (field: RegisterField, message: string) => {
      setErrorField(field);
      setError(message);
    };

    if (!name.trim()) {
      showValidationError("name", "من فضلك اكتب الاسم.");
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      showValidationError("email", "من فضلك اكتب بريدًا إلكترونيًا صحيحًا.");
      return;
    }
    if (!isValidPhoneInput(phone, country)) {
      showValidationError("phone", "رقم الموبايل غير صحيح. تأكد من كود الدولة وعدد الأرقام.");
      return;
    }
    if (password.length < 8) {
      showValidationError("password", "كلمة السر يجب ألا تقل عن 8 حروف أو أرقام.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await register({ name, email, phone: phoneForSubmit(phone, country), password });
      onRegistered(response.email, response.message);
    } catch (requestError) {
      const duplicateField = duplicateAccountField(requestError);
      setDuplicate(duplicateField);
      setError(duplicateField ? DUPLICATE_MESSAGES[duplicateField] : friendlyApiError(requestError));
      if (duplicateField) {
        setErrorField(duplicateField);
      } else if (requestError instanceof ApiError) {
        const field = Object.keys(requestError.errors ?? {})[0];
        if (["name", "email", "phone", "password"].includes(field)) {
          setErrorField(field as RegisterField);
        }
      }
    } finally {
      setSubmitting(false);
    }
  }

  const bg = fieldBackgroundClassName;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div><label className="mb-1.5 block text-sm font-bold">الاسم</label><input type="text" value={name} onChange={(event) => { setName(event.target.value); if (errorField === "name") { setError(""); setErrorField(null); } }} required autoComplete="name" autoFocus={autoFocus} aria-invalid={errorField === "name"} className={`h-12 w-full rounded-xl border px-4 transition-colors focus-visible:outline-none focus-visible:ring-2 ${errorField === "name" ? "border-red-400 bg-red-50/40 focus-visible:ring-red-200" : `border-[var(--color-border)] ${bg} focus-visible:ring-[var(--color-primary)]`}`} /></div>
      <div><label className="mb-1.5 block text-sm font-bold">الإيميل</label><input type="email" value={email} onChange={(event) => { setEmail(event.target.value); if (errorField === "email") { setError(""); setErrorField(null); } }} required autoComplete="email" aria-invalid={errorField === "email"} className={`h-12 w-full rounded-xl border px-4 transition-colors focus-visible:outline-none focus-visible:ring-2 ${errorField === "email" ? "border-red-400 bg-red-50/40 focus-visible:ring-red-200" : `border-[var(--color-border)] ${bg} focus-visible:ring-[var(--color-primary)]`}`} /></div>
      <div><label className="mb-1.5 block text-sm font-bold">رقم الموبايل</label><PhoneInput value={phone} onChange={(value) => { setPhone(value); if (errorField === "phone") { setError(""); setErrorField(null); } }} country={country} onCountryChange={setCountry} invalid={errorField === "phone"} inputBackgroundClassName={bg} /><p className="mt-1 text-sm text-[var(--color-muted)]">اكتب الرقم بدون الصفر الأول</p></div>
      <div><label className="mb-1.5 block text-sm font-bold">كلمة السر</label><PasswordInput value={password} onChange={(value) => { setPassword(value); if (errorField === "password") { setError(""); setErrorField(null); } }} autoComplete="new-password" minLength={8} invalid={errorField === "password"} className={`h-12 w-full rounded-xl border px-4 transition-colors ${errorField === "password" ? "border-red-400 bg-red-50/40 focus-visible:ring-red-200" : `border-[var(--color-border)] ${bg}`}`} /><p className="mt-1 text-sm text-[var(--color-muted)]">8 حروف أو أرقام على الأقل</p></div>
      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-red-700 shadow-sm">
          <AlertCircle className="mt-0.5 shrink-0" size={19} />
          <div>
            <p className="text-sm font-bold">راجع البيانات التالية</p>
            <p className="mt-0.5 text-sm leading-6">{error}</p>
            {duplicate && onSwitchToLogin && (
              <button
                type="button"
                onClick={() => onSwitchToLogin(loginPrefillFor(duplicate, phone, country))}
                className="mt-2 inline-flex h-10 items-center rounded-full bg-red-600 px-4 text-sm font-bold text-white hover:bg-red-700"
              >
                تسجيل الدخول
              </button>
            )}
          </div>
        </div>
      )}
      <button type="submit" disabled={submitting} className="h-12 w-full rounded-full bg-[var(--color-primary)] font-bold text-[var(--color-on-primary)] transition-opacity hover:opacity-90 disabled:opacity-50">{submitting ? "جاري إنشاء الحساب..." : "إنشاء الحساب"}</button>
    </form>
  );
}
