import { useEffect } from "react";
import { NavLink } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Users,
  BookOpen,
  CreditCard,
  Tag,
  MessageSquareQuote,
  Settings,
  X,
  Shield,
} from "lucide-react";

const navItems = [
  { to: "/admin", label: "لوحة التحكم", icon: LayoutDashboard, end: true },
  { to: "/admin/users", label: "المستخدمين", icon: Users },
  { to: "/admin/courses", label: "الكورسات", icon: BookOpen },
  { to: "/admin/payments", label: "المدفوعات", icon: CreditCard },
  { to: "/admin/discount-codes", label: "أكواد الخصم", icon: Tag },
  { to: "/admin/testimonials", label: "آراء العملاء", icon: MessageSquareQuote },
  { to: "/admin/settings", label: "الإعدادات", icon: Settings },
];

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-bold transition-colors ${
    isActive
      ? "bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-sm"
      : "text-[var(--color-fg)] hover:bg-[var(--color-subtle)]"
  }`;

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-1" aria-label="قوائم الأدمن">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink key={item.to} to={item.to} end={item.end} onClick={onNavigate} className={navLinkClass}>
            <Icon size={17} strokeWidth={1.75} />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}

/**
 * Desktop: fixed panel on the start side (right in RTL), below the 64px header.
 * Mobile: drawer controlled by AdminLayout; the trigger button lives in AdminHeader.
 */
export function AdminSidebar({ mobileOpen, onMobileClose }: { mobileOpen: boolean; onMobileClose: () => void }) {
  // Close drawer on Escape
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onMobileClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen, onMobileClose]);

  // Lock body scroll while the drawer is open
  useEffect(() => {
    if (!mobileOpen) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:flex-col fixed top-16 bottom-0 start-0 z-30 w-60 border-e border-[var(--color-border)] bg-[var(--color-card)] p-4 overflow-y-auto">
        <div className="flex items-center gap-2 px-2 pb-4 mb-4 border-b border-[var(--color-border)]">
          <Shield size={18} className="text-[var(--color-primary)]" strokeWidth={1.75} />
          <span className="font-bold text-sm text-[var(--color-muted)]">القوائم</span>
        </div>
        <NavList />
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={onMobileClose}
              className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm lg:hidden"
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="قوائم الأدمن"
              // start-0 = right edge in RTL, so +100% slides it off-screen to the right
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="fixed top-0 bottom-0 start-0 z-[70] w-72 max-w-[85vw] bg-[var(--color-card)] border-e border-[var(--color-border)] flex flex-col p-4 overflow-y-auto lg:hidden"
            >
              <div className="flex items-center justify-between pb-4 mb-3 border-b border-[var(--color-border)]">
                <div className="flex items-center gap-2">
                  <Shield size={18} className="text-[var(--color-primary)]" strokeWidth={1.75} />
                  <span className="font-bold text-sm text-[var(--color-fg)]">القوائم</span>
                </div>
                <button
                  type="button"
                  onClick={onMobileClose}
                  aria-label="إغلاق القائمة"
                  className="grid place-items-center w-10 h-10 rounded-full hover:bg-[var(--color-subtle)]"
                >
                  <X size={18} strokeWidth={1.75} />
                </button>
              </div>
              <NavList onNavigate={onMobileClose} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
