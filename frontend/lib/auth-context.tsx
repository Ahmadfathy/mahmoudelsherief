import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ApiError,
  STUDENT_SESSION_EXPIRED_EVENT,
  apiRequest,
  getStudentToken,
  setStudentToken,
} from "@/lib/api";
import { trackEvent } from "@/lib/analytics";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: "student" | "admin";
  status: "active" | "suspended";
  approvedCourseSlugs: string[];
};

export type LoginResult = "ok" | "invalid" | "admin_account" | "suspended" | "email_not_verified" | "error";

/** `email` is set only for "email_not_verified": the account's address, to continue with the OTP step. */
export type LoginOutcome = { status: LoginResult; email?: string };

// Remembers a registration whose email code hasn't been entered yet, so a reload or a closed modal
// can bring the student back to the OTP step. Set after register / an unverified login, cleared on
// successful verification or when the student explicitly goes back.
const PENDING_VERIFICATION_KEY = "pendingVerificationEmail";

export function getPendingVerificationEmail(): string | null {
  try {
    return window.localStorage.getItem(PENDING_VERIFICATION_KEY);
  } catch {
    return null;
  }
}

export function setPendingVerificationEmail(email: string | null) {
  try {
    if (email) window.localStorage.setItem(PENDING_VERIFICATION_KEY, email);
    else window.localStorage.removeItem(PENDING_VERIFICATION_KEY);
  } catch {
    // Storage unavailable (private mode etc.): the flow still works within the open page.
  }
}

type RegisterInput = {
  name: string;
  email: string;
  phone: string;
  password: string;
  courseId?: string;
};

type AuthContextValue = {
  user: AuthUser | null;
  /** True while a saved session is being checked: we don't know yet whether the visitor is logged in. */
  loading: boolean;
  /** A saved session exists but couldn't be checked (offline, timeout, 5xx). It is kept, not logged out. */
  sessionError: boolean;
  retryingSession: boolean;
  retrySession: () => Promise<void>;
  login: (phone: string, password: string) => Promise<LoginOutcome>;
  register: (input: RegisterInput) => Promise<{ email: string; message: string }>;
  verifyRegistration: (email: string, otp: string, courseId?: string) => Promise<void>;
  resendRegistrationOtp: (email: string) => Promise<string>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshAccess: () => Promise<void>;
  requestSubscription: (courseId: string, notes?: string) => Promise<void>;
  hasAccess: (courseSlug: string) => boolean;
};

type ApiUser = {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  role: "student" | "admin";
  status: "active" | "suspended";
};

const AuthContext = createContext<AuthContextValue | null>(null);

function mapUser(user: ApiUser, approvedCourseSlugs: string[] = []): AuthUser {
  return {
    id: String(user.id),
    name: user.name,
    email: user.email,
    phone: user.phone ?? "",
    role: user.role,
    status: user.status,
    approvedCourseSlugs,
  };
}

async function fetchApprovedSlugs(token: string) {
  const response = await apiRequest<{
    subscriptions: Array<{ course?: { slug?: string } }>;
  }>("/my-courses", { token });
  return response.subscriptions
    .map((subscription) => subscription.course?.slug)
    .filter((slug): slug is string => Boolean(slug));
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  // Guests (no saved token) are known to be logged out from the first render.
  const [loading, setLoading] = useState(() => Boolean(getStudentToken()));
  const [sessionError, setSessionError] = useState(false);
  const [retryingSession, setRetryingSession] = useState(false);
  const restoringSession = useRef(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const checkingSession = useRef(false);

  const restoreSession = useCallback(async () => {
    const token = getStudentToken();
    if (!token) {
      setSessionError(false);
      setLoading(false);
      return;
    }
    if (restoringSession.current) return;

    restoringSession.current = true;
    setRetryingSession(true);
    try {
      const response = await apiRequest<{ user: ApiUser }>("/me", { token });
      const slugs = response.user.role === "student" ? await fetchApprovedSlugs(token) : [];
      // The visitor logged in or out while this was running: that result wins.
      if (getStudentToken() !== token) return;
      setUser(mapUser(response.user, slugs));
      setSessionError(false);
    } catch (error) {
      // Only an explicit 401 ends the session (apiRequest has already emitted the expired event).
      // Network errors and 5xx keep the token; the effect below tries again.
      const currentToken = getStudentToken();
      if (currentToken && currentToken !== token) return; // logged in again meanwhile
      if (error instanceof ApiError && error.status === 401) {
        setStudentToken(null);
        setUser(null);
        setSessionError(false);
      } else if (currentToken) {
        setSessionError(true);
      }
    } finally {
      restoringSession.current = false;
      setRetryingSession(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void restoreSession();
  }, [restoreSession]);

  // Reconnect on its own: when the network is back, when the tab is reopened, and every 10 seconds.
  useEffect(() => {
    if (!sessionError) return;
    const retry = () => void restoreSession();
    const retryWhenVisible = () => {
      if (document.visibilityState === "visible") retry();
    };
    const interval = window.setInterval(retryWhenVisible, 10_000);
    window.addEventListener("online", retry);
    document.addEventListener("visibilitychange", retryWhenVisible);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("online", retry);
      document.removeEventListener("visibilitychange", retryWhenVisible);
    };
  }, [sessionError, restoreSession]);

  useEffect(() => {
    const expireSession = () => {
      setStudentToken(null);
      setUser(null);
      setSessionError(false);
      setSessionExpired(true);
    };

    window.addEventListener(STUDENT_SESSION_EXPIRED_EVENT, expireSession);
    return () => window.removeEventListener(STUDENT_SESSION_EXPIRED_EVENT, expireSession);
  }, []);

  useEffect(() => {
    if (!user || user.role !== "student") return;

    const verifySession = async () => {
      const token = getStudentToken();
      if (!token || checkingSession.current) return;

      checkingSession.current = true;
      try {
        await apiRequest("/me", { token });
      } catch (error) {
        // apiRequest emits the session-expired event for 401 responses. Network
        // errors are deliberately ignored so a temporary outage does not log out.
        if (!(error instanceof ApiError) || error.status !== 401) return;
      } finally {
        checkingSession.current = false;
      }
    };

    const interval = window.setInterval(() => void verifySession(), 25_000);
    const verifyWhenActive = () => {
      if (document.visibilityState === "visible") void verifySession();
    };
    window.addEventListener("focus", verifyWhenActive);
    document.addEventListener("visibilitychange", verifyWhenActive);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", verifyWhenActive);
      document.removeEventListener("visibilitychange", verifyWhenActive);
    };
  }, [user?.id, user?.role]);

  async function login(phone: string, password: string): Promise<LoginOutcome> {
    try {
      const response = await apiRequest<{ user: ApiUser; token: string }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ phone, password, device_name: "academy-web", login_as: "student" }),
      });
      if (response.user.role !== "student") {
        try {
          await apiRequest("/auth/logout", { method: "POST", token: response.token });
        } catch {
          // The unexpected token is discarded below even if revocation is unavailable.
        }
        return { status: "admin_account" };
      }
      setSessionExpired(false);
      setStudentToken(response.token);
      const slugs = response.user.role === "student" ? await fetchApprovedSlugs(response.token) : [];
      setUser(mapUser(response.user, slugs));
      setSessionError(false);
      trackEvent("login", { role: "student" });
      return { status: "ok" };
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) {
        if (error.code === "email_not_verified") {
          const email = typeof error.payload?.email === "string" ? error.payload.email : undefined;
          if (email) {
            setPendingVerificationEmail(email);
            return { status: "email_not_verified", email };
          }
        }
        if (error.message.includes("حساب أدمن")) return { status: "admin_account" };
        return { status: "invalid" };
      }
      if (error instanceof ApiError && error.status === 403) return { status: "suspended" };
      return { status: "error" };
    }
  }

  async function register(input: RegisterInput) {
    const response = await apiRequest<{ email: string; message: string }>("/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: input.name,
        email: input.email,
        phone: input.phone || null,
        password: input.password,
        password_confirmation: input.password,
        device_name: "academy-web",
      }),
    });
    setPendingVerificationEmail(response.email);
    return response;
  }

  async function verifyRegistration(email: string, otp: string, courseId?: string) {
    const response = await apiRequest<{ user: ApiUser; token: string }>("/auth/verify-registration", {
      method: "POST",
      body: JSON.stringify({ email, otp, device_name: "academy-web" }),
    });
    setPendingVerificationEmail(null);
    setSessionExpired(false);
    setStudentToken(response.token);
    setUser(mapUser(response.user));
    setSessionError(false);
    trackEvent("register_account");
    if (courseId) {
      await apiRequest("/subscriptions", {
        method: "POST",
        token: response.token,
        body: JSON.stringify({ course_id: Number(courseId) }),
      });
    }
  }

  async function resendRegistrationOtp(email: string) {
    const response = await apiRequest<{ message: string }>("/auth/resend-registration-otp", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
    return response.message;
  }

  async function refreshAccess() {
    const token = getStudentToken();
    if (!token || !user) return;
    const slugs = await fetchApprovedSlugs(token);
    setUser((current) => (current ? { ...current, approvedCourseSlugs: slugs } : current));
  }

  async function refreshProfile() {
    const token = getStudentToken();
    if (!token) return;
    const response = await apiRequest<{ user: ApiUser }>("/me", { token });
    setUser((current) => mapUser(response.user, current?.approvedCourseSlugs ?? []));
  }

  async function requestSubscription(courseId: string, notes?: string) {
    const token = getStudentToken();
    if (!token) throw new ApiError("يجب تسجيل الدخول أولًا.", 401);
    await apiRequest("/subscriptions", {
      method: "POST",
      token,
      body: JSON.stringify({ course_id: Number(courseId), notes: notes || null }),
    });
  }

  async function logout() {
    const token = getStudentToken();
    try {
      if (token) await apiRequest("/auth/logout", { method: "POST", token });
    } finally {
      setStudentToken(null);
      setUser(null);
      setSessionError(false);
    }
  }

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      sessionError,
      retryingSession,
      retrySession: restoreSession,
      login,
      register,
      verifyRegistration,
      resendRegistrationOtp,
      logout,
      refreshProfile,
      refreshAccess,
      requestSubscription,
      hasAccess: (courseSlug) => Boolean(user?.approvedCourseSlugs.includes(courseSlug)),
    }),
    [user, loading, sessionError, retryingSession, restoreSession]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      {sessionExpired && (
        <div
          className="fixed inset-0 z-[200] grid place-items-center bg-black/45 px-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="session-expired-title"
          dir="rtl"
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-7 text-center shadow-2xl">
            <h2 id="session-expired-title" className="text-2xl font-bold text-gray-950">
              تم تسجيل خروجك
            </h2>
            <p className="mt-3 leading-7 text-gray-600">
              تم فتح الحساب من جهاز أو متصفح آخر، لذلك أُغلقت هذه الجلسة لحماية حسابك.
            </p>
            <button
              type="button"
              onClick={() => setSessionExpired(false)}
              className="mt-6 w-full rounded-full bg-[var(--color-primary)] px-5 py-3 font-bold text-white"
            >
              تسجيل الدخول مرة أخرى
            </button>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
