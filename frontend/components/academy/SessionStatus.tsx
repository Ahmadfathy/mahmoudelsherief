import { Loader2, WifiOff } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";

/** Neutral full-page loading state, used while we don't know yet whether the visitor is logged in. */
export function LoadingShell({ label = "جاري التحميل..." }: { label?: string }) {
  return (
    <div role="status" className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-5 text-center text-[var(--color-muted)]">
      <Loader2 size={32} className="animate-spin text-[var(--color-primary)]" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}

/**
 * Shown instead of a "log in" prompt when there is a saved session that couldn't be checked
 * (offline, timeout, 5xx). The session is kept and re-checked automatically; the button is for
 * people who don't want to wait.
 */
export function SessionConnectionError() {
  const { retrySession, retryingSession } = useAuth();
  return (
    <div role="alert" className="flex min-h-[60vh] flex-col items-center justify-center px-5 text-center">
      <span className="mb-5 grid h-16 w-16 place-items-center rounded-full bg-[var(--color-subtle)] text-[var(--color-primary)]">
        <WifiOff size={28} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <h1 className="mb-2 text-xl font-black">تعذر الاتصال بالسيرفر</h1>
      <p className="mb-6 max-w-sm leading-7 text-[var(--color-muted)]">حسابك لسه مسجّل. تأكد من اتصال الإنترنت، وهنحاول تاني تلقائيًا.</p>
      <button
        type="button"
        onClick={() => void retrySession()}
        disabled={retryingSession}
        className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[var(--color-primary)] px-8 font-bold text-[var(--color-on-primary)] transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {retryingSession && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
        {retryingSession ? "جاري المحاولة..." : "حاول مرة تانية"}
      </button>
      <Link to="/" className="tap-link mt-3 text-sm text-[var(--color-muted)] hover:text-[var(--color-fg)]">العودة للصفحة الرئيسية</Link>
    </div>
  );
}
