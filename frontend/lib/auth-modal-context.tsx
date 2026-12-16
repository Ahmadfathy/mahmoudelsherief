import { createContext, useContext, useState, type ReactNode } from "react";
import { AuthModal, type AuthMode } from "@/components/academy/AuthModal";

// Context مشترك عشان أي صفحة (هيدر الأكاديمية، صفحة كورس مقفولة، صفحة
// الدفع) تقدر تفتح نفس modal الدخول/التسجيل من غير ما تكرره، ومن غير ما
// المستخدم يسيب الصفحة اللي هو فيها.

type AuthModalContextValue = {
  open: (mode?: AuthMode) => void;
  /** Alias for `open("login")`, kept for existing callers. */
  openLogin: () => void;
  openRegister: () => void;
  close: () => void;
};

const AuthModalContext = createContext<AuthModalContextValue | null>(null);

export function AuthModalProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<AuthMode>("login");

  function open(nextMode: AuthMode = "login") {
    setMode(nextMode);
    setIsOpen(true);
  }

  const value: AuthModalContextValue = {
    open,
    openLogin: () => open("login"),
    openRegister: () => open("register"),
    close: () => setIsOpen(false),
  };

  return (
    <AuthModalContext.Provider value={value}>
      {children}
      <AuthModal open={isOpen} onClose={() => setIsOpen(false)} initialMode={mode} />
    </AuthModalContext.Provider>
  );
}

export function useAuthModal(): AuthModalContextValue {
  const ctx = useContext(AuthModalContext);
  if (!ctx) throw new Error("useAuthModal must be used within AuthModalProvider");
  return ctx;
}
