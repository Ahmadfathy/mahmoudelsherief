import { useCallback, useState, type ReactNode } from "react";
import { AdminHeader } from "./AdminHeader";
import { AdminSidebar } from "./AdminSidebar";

/** Shell for every admin page: full-width header + start-side sidebar + unconstrained main. */
export function AdminLayout({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const closeSidebar = useCallback(() => setSidebarOpen(false), []);

  return (
    <div className="min-h-screen bg-[var(--color-bg)]" dir="rtl">
      <AdminHeader onOpenSidebar={() => setSidebarOpen(true)} />
      <AdminSidebar mobileOpen={sidebarOpen} onMobileClose={closeSidebar} />
      <main className="min-w-0 lg:ms-60 px-5 md:px-8 py-6 md:py-10">{children}</main>
    </div>
  );
}
