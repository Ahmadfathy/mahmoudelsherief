
import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X, Camera, GraduationCap, CircleUserRound, Shield } from "lucide-react";
import { navItems } from "@/lib/content";
import { ThemeToggle } from "./ThemeToggle";
import { config } from "@/lib/config";
import { Link } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";
import { useAdminSession } from "@/lib/admin-auth";
import { useMainCourseSubscription } from "@/lib/subscription";
import { useAuthModal } from "@/lib/auth-modal-context";
import { trackEvent } from "@/lib/analytics";

export function Header() {
  const { user, loading, sessionError } = useAuth();
  // A saved session that is still being checked counts as "has an account" here: no "subscribe" flash.
  const hasAccount = Boolean(user) || loading || sessionError;
  const { openRegister } = useAuthModal();
  const { isAdmin, checking } = useAdminSession();
  // Admin takes precedence over the student state; wait for the /me check to avoid a flash
  const showAdmin = isAdmin && !checking;
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeId, setActiveId] = useState<string>("hero");
  const [mobileOpen, setMobileOpen] = useState(false);
  const lastScrollY = useRef(0);
  // Subscribed students don't get the pricing link (the section is hidden). While loading the
  // full menu is shown: `isSubscribed` is false until ready, and menu flicker is low-cost.
  const { ready: subscriptionReady, isSubscribed } = useMainCourseSubscription();
  const visibleNavItems = useMemo(
    () => (isSubscribed ? navItems.filter((item) => item.id !== "pricing") : navItems),
    [isSubscribed]
  );
  const desktopNavIds: readonly string[] = ["hero", "about", "course", "features", "pricing", "contact"];
  const desktopNavItems = visibleNavItems.filter((item) => desktopNavIds.includes(item.id));
  const ticking = useRef(false);

  // Hide on scroll down, show on scroll up
  useEffect(() => {
    function onScroll() {
      if (ticking.current) return;
      ticking.current = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        setScrolled(y > 40);

        // Only act after threshold to avoid jitter at top
        if (y < 80) {
          setHidden(false);
        } else if (y > lastScrollY.current + 5) {
          setHidden(true);
        } else if (y < lastScrollY.current - 5) {
          setHidden(false);
        }
        lastScrollY.current = y;
        ticking.current = false;
      });
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Active section observer
  useEffect(() => {
    const observers: IntersectionObserver[] = [];
    navItems.forEach((item) => {
      const el = document.getElementById(item.id);
      if (!el) return;
      const obs = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) setActiveId(item.id);
        },
        { rootMargin: "-40% 0px -55% 0px", threshold: 0 }
      );
      obs.observe(el);
      observers.push(obs);
    });
    return () => observers.forEach((o) => o.disconnect());
    // Re-run once loading settles: Pricing mounts only after the subscription check is ready.
  }, [subscriptionReady, isSubscribed]);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  // Close mobile menu on escape
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <motion.header
        initial={{ y: 0 }}
        animate={{ y: hidden ? "-100%" : 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 backdrop-blur-md bg-[var(--color-bg)]/80
          ${scrolled ? "border-b border-[var(--color-border)]" : ""}`}
      >
        <div className="max-w-7xl mx-auto px-5 md:px-8 h-16 md:h-20 flex items-center justify-between gap-4">
          {/* Logo */}
          <a
            href="#hero"
            className="flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap font-bold text-xl group"
            style={{ fontFamily: "var(--font-display)" }}
          >
            <img
              src="/logo.jpg"
              alt="Logo"
              className="w-9 h-9 rounded-full object-cover transition-transform duration-300 group-hover:scale-110"
            />
            {/* Short brand on phones, and again between lg and xl to leave room for the desktop nav */}
            <span className="text-[var(--color-fg)] hidden md:inline lg:hidden xl:inline">{config.brandName}</span>
            <span className="text-[var(--color-fg)] md:hidden lg:inline xl:hidden">MS</span>
          </a>

          {/* Desktop nav — compact between lg and xl, where the full spacing doesn't fit */}
          <nav className="hidden lg:flex items-center xl:gap-1">
            {desktopNavItems.map((item) => {
              const isActive = activeId === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  className="relative inline-flex min-h-10 items-center whitespace-nowrap px-2 xl:px-4 text-sm font-medium transition-colors duration-200 hover:text-[var(--color-primary)]"
                >
                  <span
                    className={`relative z-10 ${isActive ? "text-[var(--color-primary)]" : "text-[var(--color-fg)]"}`}
                  >
                    {item.label}
                  </span>
                  {isActive && (
                    <motion.span
                      layoutId="active-pill"
                      className="absolute inset-0 bg-[var(--color-primary)]/10 rounded-full"
                      transition={{
                        type: "spring",
                        stiffness: 380,
                        damping: 30,
                      }}
                    />
                  )}
                  {isActive && (
                    <motion.span
                      layoutId="active-underline"
                      className="absolute -bottom-0.5 inset-x-3 h-0.5 bg-[var(--color-primary)] rounded-full"
                      transition={{
                        type: "spring",
                        stiffness: 380,
                        damping: 30,
                      }}
                    />
                  )}
                </a>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-3 lg:gap-2 xl:gap-3">
            <Link
              to="/academy"
              className="hidden lg:inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap text-sm font-bold px-3 xl:px-4 rounded-full border border-[var(--color-border)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] transition-colors"
            >
              <GraduationCap size={16} strokeWidth={1.75} />
              الأكاديمية
            </Link>
            {showAdmin ? (
              <Link
                to="/admin"
                className="hidden lg:inline-flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap bg-[var(--color-fg)] text-[var(--color-bg)] text-sm font-bold px-4 xl:px-5 rounded-full hover:scale-105 transition-transform"
              >
                <Shield size={16} strokeWidth={2} />
                لوحة الأدمن
              </Link>
            ) : hasAccount ? (
              <Link
                to="/dashboard"
                aria-label="الدخول إلى حسابي"
                title="حسابي"
                className="hidden lg:grid h-10 w-10 place-items-center rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] transition-transform hover:scale-105"
              >
                <CircleUserRound size={22} strokeWidth={1.8} />
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => { trackEvent("click_subscribe", { location: "header" }); openRegister(); }}
                className="hidden lg:inline-flex min-h-10 items-center justify-center whitespace-nowrap bg-[var(--color-primary)] text-[var(--color-on-primary)] text-sm font-bold px-4 xl:px-5 rounded-full hover:scale-105 transition-transform"
              >
                اشترك الآن
              </button>
            )}
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="فتح القائمة"
              className="lg:hidden grid place-items-center w-10 h-10 rounded-full border border-[var(--color-border)] hover:border-[var(--color-fg)] transition-colors"
            >
              <Menu size={20} strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </motion.header>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm lg:hidden"
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="fixed top-0 bottom-0 end-0 z-[70] w-[85%] max-w-sm bg-[var(--color-bg)] border-s border-[var(--color-border)] flex flex-col overflow-y-auto lg:hidden"
            >
              <div className="flex items-center justify-between p-5 border-b border-[var(--color-border)]">
                <span
                  className="font-bold text-lg"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  MS
                </span>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="إغلاق القائمة"
                  className="grid place-items-center w-10 h-10 rounded-full hover:bg-[var(--color-subtle)] transition-colors"
                >
                  <X size={20} strokeWidth={1.75} />
                </button>
              </div>

              {/* Short screens (phone in landscape): the whole drawer scrolls, otherwise only the links do. */}
              <nav className="flex-1 overflow-y-auto p-5 [@media(max-height:500px)]:flex-none [@media(max-height:500px)]:overflow-visible">
                <ul className="space-y-1">
                  {visibleNavItems.map((item, i) => (
                    <motion.li
                      key={item.id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{
                        duration: 0.3,
                        delay: 0.05 * i,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                    >
                      <a
                        href={`#${item.id}`}
                        onClick={() => setMobileOpen(false)}
                        className={`flex items-center gap-4 p-4 rounded-xl transition-colors
                          ${activeId === item.id ? "bg-[var(--color-primary)]/10 text-[var(--color-primary)]" : "hover:bg-[var(--color-subtle)]"}`}
                      >
                        <span
                          className="text-xs tabular text-[var(--color-muted)]"
                          style={{ fontFamily: "var(--font-display)" }}
                        >
                          {/* Renumber by position so hiding "pricing" doesn't leave a gap (07 → 09) */}
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <span className="text-lg font-bold">{item.label}</span>
                      </a>
                    </motion.li>
                  ))}
                </ul>
              </nav>

              <div className="p-5 border-t border-[var(--color-border)] flex flex-col gap-5">
                <Link
                  to="/academy"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-center gap-2 w-full border border-[var(--color-border)] text-[var(--color-fg)] text-base font-bold py-3.5 rounded-xl hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] active:scale-[0.98] transition-all"
                >
                  <GraduationCap size={18} strokeWidth={1.75} />
                  الأكاديمية
                </Link>
                {showAdmin ? (
                  <Link
                    to="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center justify-center gap-2 w-full bg-[var(--color-fg)] text-[var(--color-bg)] text-base font-bold py-3.5 rounded-xl hover:opacity-90 active:scale-[0.98] transition-all"
                  >
                    <Shield size={20} strokeWidth={1.8} />
                    لوحة الأدمن
                  </Link>
                ) : !hasAccount ? (
                <button
                  type="button"
                  onClick={() => { trackEvent("click_subscribe", { location: "header" }); setMobileOpen(false); openRegister(); }}
                  className="flex items-center justify-center gap-2 w-full bg-[var(--color-primary)] text-[var(--color-on-primary)] text-base font-bold py-3.5 rounded-xl hover:opacity-90 active:scale-[0.98] transition-all"
                >
                  اشترك الآن
                </button>
                ) : (
                <Link
                  to="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-center gap-2 w-full bg-[var(--color-primary)] text-[var(--color-on-primary)] text-base font-bold py-3.5 rounded-xl hover:opacity-90 active:scale-[0.98] transition-all"
                >
                  <CircleUserRound size={20} strokeWidth={1.8} />
                  حسابي
                </Link>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-sm text-[var(--color-muted)]">
                    المظهر
                  </span>
                  <ThemeToggle />
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
