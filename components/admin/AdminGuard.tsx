import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAdminSession } from "@/lib/admin-auth";

/** Auth-only guard. Page chrome (header/sidebar) comes from AdminLayout, rendered inside the guard. */
export function AdminGuard({ children }: { children: ReactNode }) {
  const { isAdmin, checking } = useAdminSession();

  if (checking) return <div className="min-h-screen grid place-items-center">جاري التحقق...</div>;

  if (!isAdmin) return <Navigate to="/admin/login" replace />;

  return <>{children}</>;
}
