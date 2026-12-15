import { useEffect, useState } from "react";
import { ADMIN_SESSION_EXPIRED_EVENT, ADMIN_TOKEN_KEY, ApiError, apiRequest, getAdminToken, setAdminToken } from "@/lib/api";

type AdminUser = { id: number; name: string; email: string; role: string; status: string };

export async function adminLogin(phone: string, password: string) {
  const response = await apiRequest<{ user: AdminUser; token: string }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ phone, password, device_name: "academy-admin", login_as: "admin" }),
  });
  if (response.user.role !== "admin") {
    try {
      await apiRequest("/auth/logout", { method: "POST", token: response.token });
    } catch {
      // The token is discarded below even if revocation is unavailable.
    }
    throw new ApiError("الحساب ده مش حساب أدمن.", 403);
  }
  setAdminToken(response.token);
  return response.user;
}

export async function adminLogout() {
  const token = getAdminToken();
  try {
    if (token) await apiRequest("/auth/logout", { method: "POST", token });
  } finally {
    setAdminToken(null);
  }
}

export function useAdminSession() {
  const [isAdmin, setIsAdmin] = useState(Boolean(getAdminToken()));
  const [checking, setChecking] = useState(Boolean(getAdminToken()));

  useEffect(() => {
    const sync = () => setIsAdmin(Boolean(getAdminToken()));
    window.addEventListener("admin-auth-changed", sync); // same-tab changes

    // Server said the admin token is invalid (401) — the ONLY automatic way the session gets cleared
    const handleExpired = () => {
      setAdminToken(null); // also fires admin-auth-changed → sync runs
    };
    window.addEventListener(ADMIN_SESSION_EXPIRED_EVENT, handleExpired);

    // Cross-tab sync: `storage` fires only in OTHER tabs when localStorage changes (key null = storage cleared)
    const handleStorage = (e: StorageEvent) => {
      if (e.key === ADMIN_TOKEN_KEY || e.key === null) sync();
    };
    window.addEventListener("storage", handleStorage);

    return () => {
      window.removeEventListener("admin-auth-changed", sync);
      window.removeEventListener(ADMIN_SESSION_EXPIRED_EVENT, handleExpired);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  useEffect(() => {
    const token = getAdminToken();
    if (!token) {
      setChecking(false);
      return;
    }
    apiRequest<{ user: AdminUser }>("/me", { token })
      .then(({ user }) => {
        // Only confirm. Never clear here — adminLogin already validated the role before saving the token.
        if (user.role === "admin") setIsAdmin(true);
      })
      .catch(() => {
        // Network or transient error — do nothing. Keep the session.
      })
      .finally(() => setChecking(false));
  }, []);

  return { isAdmin, checking, login: adminLogin, logout: adminLogout };
}
