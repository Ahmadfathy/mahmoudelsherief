import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { AuthModal, type AuthMode } from "@/components/academy/AuthModal";
import type { LoginPrefill } from "@/components/academy/RegisterForm";
import { getPendingVerificationEmail, setPendingVerificationEmail, useAuth } from "@/lib/auth-context";

// Pages that run their own OTP step, or where a student modal doesn't belong.
const NO_AUTO_OPEN_PREFIXES = ["/admin", "/subscribe", "/academy/subscribe", "/forgot-password", "/reset-password"];
// Once per browser tab session, so closing the modal isn't undone on every navigation.
const AUTO_OPENED_KEY = "pendingVerificationPrompted";

// Context مشترك عشان أي صفحة (هيدر الأكاديمية، صفحة كورس مقفولة، صفحة
// الدفع) تقدر تفتح نفس modal الدخول/التسجيل من غير ما تكرره، ومن غير ما
// المستخدم يسيب الصفحة اللي هو فيها.

type AuthModalContextValue = {
  /** `loginPrefill`: start the login tab with a phone / notice (duplicate-account shortcut). */
  open: (mode?: AuthMode, loginPrefill?: LoginPrefill) => void;
  /** Alias for `open("login")`, kept for existing callers. */
  openLogin: () => void;
  openRegister: () => void;
  close: () => void;
};

const AuthModalContext = createContext<AuthModalContextValue | null>(null);

export function AuthModalProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<AuthMode>("login");
  const [loginPrefill, setLoginPrefill] = useState<LoginPrefill | null>(null);

  function open(nextMode: AuthMode = "login", nextLoginPrefill?: LoginPrefill) {
    setMode(nextMode);
    setLoginPrefill(nextLoginPrefill ?? null);
    setIsOpen(true);
  }

  // An unfinished registration (reload, or came back later): reopen the modal at its OTP step.
  // No code is re-sent here; the student can press "إعادة إرسال الكود".
  const { user, loading, sessionError } = useAuth();
  const { pathname } = useLocation();
  const autoOpened = useRef(false);
  useEffect(() => {
    if (loading || sessionError || autoOpened.current) return;
    const pending = getPendingVerificationEmail();
    if (!pending) return;
    if (user) {
      // Already signed in (verified elsewhere): the leftover marker is stale.
      setPendingVerificationEmail(null);
      return;
    }
    if (NO_AUTO_OPEN_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) return;
    try {
      if (window.sessionStorage.getItem(AUTO_OPENED_KEY)) return;
      window.sessionStorage.setItem(AUTO_OPENED_KEY, "1");
    } catch {
      // sessionStorage unavailable: fall back to once per page load (the ref below).
    }
    autoOpened.current = true;
    open("register");
  }, [loading, sessionError, user, pathname]);

  const value: AuthModalContextValue = {
    open,
    openLogin: () => open("login"),
    openRegister: () => open("register"),
    close: () => setIsOpen(false),
  };

  return (
    <AuthModalContext.Provider value={value}>
      {children}
      <AuthModal open={isOpen} onClose={() => setIsOpen(false)} initialMode={mode} initialLoginPrefill={loginPrefill} />
    </AuthModalContext.Provider>
  );
}

export function useAuthModal(): AuthModalContextValue {
  const ctx = useContext(AuthModalContext);
  if (!ctx) throw new Error("useAuthModal must be used within AuthModalProvider");
  return ctx;
}
