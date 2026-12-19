import { NavLink, Link, useNavigate } from "react-router-dom";
import { LogOut, Shield, UserRoundCog, Menu, Home } from "lucide-react";
import { adminLogout } from "@/lib/admin-auth";

const profileLinkClass = ({ isActive }: { isActive: boolean }) =>
  `h-10 px-4 rounded-full text-sm font-bold flex items-center gap-1.5 transition-colors ${
    isActive
      ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]"
      : "hover:bg-[var(--color-subtle)] text-[var(--color-fg)]"
  }`;

export function AdminHeader({ onOpenSidebar }: { onOpenSidebar?: () => void }) {
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-40 backdrop-blur-md bg-[var(--color-bg)]/90 border-b border-[var(--color-border)]">
      <div className="w-full px-5 md:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {/* Mobile sidebar trigger */}
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label="فتح قائمة الأدمن"
            className="lg:hidden grid place-items-center w-10 h-10 rounded-full border border-[var(--color-border)] hover:border-[var(--color-fg)] transition-colors"
          >
            <Menu size={18} strokeWidth={1.75} />
          </button>

          {/* Brand */}
          <div className="flex items-center gap-2 font-bold" style={{ fontFamily: "var(--font-display)" }}>
            <Shield size={20} className="text-[var(--color-primary)]" strokeWidth={1.75} />
            <span className="hidden sm:inline">لوحة تحكم الأدمن</span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {/* Back to public site — text on desktop, icon-only on mobile */}
          <Link
            to="/"
            className="hidden md:inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-bold text-[var(--color-fg)] hover:bg-[var(--color-subtle)] transition-colors"
          >
            <Home size={15} strokeWidth={1.75} />
            <span>العودة للموقع</span>
          </Link>
          <Link
            to="/"
            aria-label="العودة للموقع"
            className="md:hidden grid place-items-center w-10 h-10 rounded-full border border-[var(--color-border)] hover:border-[var(--color-fg)] text-[var(--color-fg)] transition-colors"
          >
            <Home size={16} strokeWidth={1.75} />
          </Link>
          <NavLink to="/admin/profile" className={profileLinkClass} aria-label="حسابي">
            <UserRoundCog size={16} />
            <span className="hidden lg:inline">حسابي</span>
          </NavLink>
          <button
            type="button"
            onClick={() => {
              void adminLogout().finally(() => navigate("/admin/login", { replace: true }));
            }}
            className="inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-bold text-red-500 transition-colors hover:bg-red-500/10"
          >
            <LogOut size={15} />
            <span className="hidden lg:inline">تسجيل الخروج</span>
          </button>
        </div>
      </div>
    </header>
  );
}
