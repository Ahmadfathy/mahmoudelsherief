import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { AcademyHeader } from "@/components/academy/AcademyHeader";
import { LoadingShell } from "@/components/academy/SessionStatus";
import { RegisterForm } from "@/components/academy/RegisterForm";
import { RegistrationOtpForm } from "@/components/academy/RegistrationOtpForm";
import { getPendingVerificationEmail, useAuth } from "@/lib/auth-context";
import { useAuthModal } from "@/lib/auth-modal-context";

export default function Subscribe() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const authModal = useAuthModal();
  // Restores an unfinished verification (reload, or came back later). No code is re-sent automatically.
  const [pendingEmail, setPendingEmail] = useState(() => getPendingVerificationEmail() ?? "");
  const [otpMessage, setOtpMessage] = useState("");

  if (!loading && user) return <Navigate to="/dashboard" replace />;

  return (
    <div className="min-h-screen bg-[var(--color-bg)]" dir="rtl">
      <AcademyHeader />
      <main className="mx-auto max-w-lg px-5 py-10 md:py-14">
        <Link to="/subscribe" className="tap-link -ms-1 mb-4 text-sm text-[var(--color-muted)] transition-colors hover:text-[var(--color-fg)]">← رجوع</Link>
        {loading ? <LoadingShell /> : pendingEmail ? (
          <RegistrationOtpForm email={pendingEmail} initialMessage={otpMessage} onVerified={() => navigate("/dashboard", { replace: true })} onBack={() => { setPendingEmail(""); setOtpMessage(""); }} />
        ) : <>
        <h1 className="mb-1 text-3xl font-black" style={{ fontFamily: "var(--font-display)" }}>إنشاء حساب جديد</h1>
        <p className="mb-7 text-[var(--color-muted)]">سجّل بياناتك، وبعدها فعّل بريدك الإلكتروني.</p>
        <RegisterForm
          onRegistered={(email, message) => { setPendingEmail(email); setOtpMessage(message); }}
          onSwitchToLogin={(prefill) => authModal.open("login", prefill)}
        />
        </>}
      </main>
    </div>
  );
}
