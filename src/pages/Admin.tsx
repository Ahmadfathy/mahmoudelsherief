import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Users,
  BookOpen,
  CreditCard,
  Tag,
  MessageSquareQuote,
  CheckCircle2,
  Clock,
  Coins,
  ArrowLeft,
  type LucideIcon,
} from "lucide-react";
import { AdminGuard } from "@/components/admin/AdminGuard";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { apiRequest, friendlyApiError, getAdminToken } from "@/lib/api";

const emptyDashboardStats = {
  students: {
    total: 0,
    active: 0,
    pendingVerification: 0,
    newThisMonth: 0,
  },
  courses: {
    total: 0,
    active: 0,
    totalLessons: 0,
    totalHours: 0,
  },
  payments: {
    pending: 0,
    verifiedThisMonth: 0,
    rejectedThisMonth: 0,
    totalRevenue: 0,
  },
  discountCodes: {
    active: 0,
    usedThisMonth: 0,
    totalSavings: 0,
  },
  testimonials: {
    total: 0,
    published: 0,
    pendingModeration: 0,
  },
};

export type DashboardStats = typeof emptyDashboardStats;

function normalizeDashboardStats(value: unknown): DashboardStats {
  const stats = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const section = <T extends Record<string, number>>(key: string, fallback: T): T => {
    const incoming = stats[key];
    return {
      ...fallback,
      ...(incoming && typeof incoming === "object" ? incoming as Partial<T> : {}),
    };
  };

  return {
    students: section("students", emptyDashboardStats.students),
    courses: section("courses", emptyDashboardStats.courses),
    payments: section("payments", emptyDashboardStats.payments),
    discountCodes: section("discountCodes", emptyDashboardStats.discountCodes),
    testimonials: section("testimonials", emptyDashboardStats.testimonials),
  };
}

const n = (value: unknown) => {
  const numericValue = Number(value ?? 0);
  return (Number.isFinite(numericValue) ? numericValue : 0).toLocaleString("en-US");
};
const egp = (value: unknown) => `${n(value)} ج.م`;

type Kpi = { label: string; value: string; icon: LucideIcon; color: string };
type AdminCourseSummary = { is_published?: boolean; lessons_count?: number };
type AdminStudentSummary = { email_verified_at?: string | null; created_at?: string };
type AdminSubscriptionSummary = { starts_at?: string | null; expires_at?: string | null };
type AdminPaymentSummary = { amount?: number | string };
type AdminDiscountSummary = { is_active?: boolean; starts_at?: string | null; ends_at?: string | null };
type AdminTestimonialSummary = { is_published?: boolean };
type PaginatedResponse<T> = { data: T[]; total?: number };
type TestimonialListResponse = { testimonials: AdminTestimonialSummary[] };

function isInCurrentMonth(value?: string | null) {
  if (!value) return false;
  const date = new Date(value);
  const now = new Date();
  return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
}

const createKpis = (stats: DashboardStats): Kpi[] => [
  { label: "إجمالي الطلاب", value: n(stats.students.total), icon: Users, color: "text-[var(--color-primary)]" },
  { label: "الاشتراكات النشطة", value: n(stats.students.active), icon: CheckCircle2, color: "text-green-600" },
  { label: "مدفوعات بانتظار المراجعة", value: n(stats.payments.pending), icon: Clock, color: "text-amber-600" },
  { label: "إجمالي الإيرادات", value: egp(stats.payments.totalRevenue), icon: Coins, color: "text-[var(--color-secondary)]" },
];

type SectionCard = {
  href: string;
  title: string;
  icon: LucideIcon;
  mainMetric: { label: string; value: string };
  subMetrics: { label: string; value: string }[];
};

const createSectionCards = (stats: DashboardStats): SectionCard[] => [
  {
    href: "/admin/subscribers",
    title: "الطلاب",
    icon: Users,
    mainMetric: { label: "إجمالي الطلاب", value: n(stats.students.total) },
    subMetrics: [
      { label: "جدد هذا الشهر", value: `+${n(stats.students.newThisMonth)}` },
      { label: "بانتظار التفعيل", value: n(stats.students.pendingVerification) },
    ],
  },
  {
    href: "/admin/courses",
    title: "الكورسات",
    icon: BookOpen,
    mainMetric: { label: "إجمالي الكورسات", value: n(stats.courses.total) },
    subMetrics: [
      { label: "نشطة", value: n(stats.courses.active) },
      { label: "إجمالي الدروس", value: n(stats.courses.totalLessons) },
    ],
  },
  {
    href: "/admin/payments",
    title: "المدفوعات",
    icon: CreditCard,
    mainMetric: { label: "بانتظار المراجعة", value: n(stats.payments.pending) },
    subMetrics: [
      { label: "مقبولة هذا الشهر", value: n(stats.payments.verifiedThisMonth) },
      { label: "مرفوضة", value: n(stats.payments.rejectedThisMonth) },
    ],
  },
  {
    href: "/admin/discount-codes",
    title: "أكواد الخصم",
    icon: Tag,
    mainMetric: { label: "أكواد نشطة", value: n(stats.discountCodes.active) },
    subMetrics: [
      { label: "استخدامات الشهر", value: n(stats.discountCodes.usedThisMonth) },
      { label: "إجمالي الخصومات", value: egp(stats.discountCodes.totalSavings) },
    ],
  },
  {
    href: "/admin/testimonials",
    title: "آراء العملاء",
    icon: MessageSquareQuote,
    mainMetric: { label: "إجمالي الآراء", value: n(stats.testimonials.total) },
    subMetrics: [
      { label: "منشورة", value: n(stats.testimonials.published) },
      { label: "بانتظار المراجعة", value: n(stats.testimonials.pendingModeration) },
    ],
  },
];

export default function Admin() {
  const [dashboardStats, setDashboardStats] = useState<DashboardStats>(emptyDashboardStats);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const kpis = useMemo(() => createKpis(dashboardStats), [dashboardStats]);
  const sectionCards = useMemo(() => createSectionCards(dashboardStats), [dashboardStats]);

  useEffect(() => {
    const token = getAdminToken();
    if (!token) return;
    setLoading(true);
    setError("");

    Promise.allSettled([
      apiRequest<{ data: DashboardStats }>("/admin/dashboard", { token }),
      apiRequest<PaginatedResponse<AdminCourseSummary>>("/admin/courses", { token }),
      apiRequest<PaginatedResponse<AdminStudentSummary>>("/admin/users?role=student", { token }),
      apiRequest<PaginatedResponse<AdminSubscriptionSummary>>("/admin/subscriptions?status=approved", { token }),
      apiRequest<PaginatedResponse<AdminPaymentSummary>>("/admin/payments?status=pending", { token }),
      apiRequest<PaginatedResponse<AdminDiscountSummary>>("/admin/discount-codes", { token }),
      apiRequest<TestimonialListResponse>("/admin/testimonials", { token }),
    ]).then(([
      dashboardResult,
      coursesResult,
      studentsResult,
      subscriptionsResult,
      paymentsResult,
      discountCodesResult,
      testimonialsResult,
    ]) => {
      let nextStats = dashboardResult.status === "fulfilled"
        ? normalizeDashboardStats(dashboardResult.value.data)
        : normalizeDashboardStats(null);

      if (coursesResult.status === "fulfilled") {
        const courses = coursesResult.value.data ?? [];
        const total = Number(coursesResult.value.total ?? courses.length);
        const receivedAllCourses = total <= courses.length;
        nextStats = {
          ...nextStats,
          courses: {
            ...nextStats.courses,
            total,
            active: receivedAllCourses
              ? courses.filter((course) => Boolean(course.is_published)).length
              : nextStats.courses.active,
            totalLessons: receivedAllCourses
              ? courses.reduce((sum, course) => sum + Number(course.lessons_count ?? 0), 0)
              : nextStats.courses.totalLessons,
          },
        };
      }

      if (studentsResult.status === "fulfilled") {
        const students = studentsResult.value.data ?? [];
        const total = Number(studentsResult.value.total ?? students.length);
        const receivedAllStudents = total <= students.length;
        nextStats = {
          ...nextStats,
          students: {
            ...nextStats.students,
            total,
            pendingVerification: receivedAllStudents
              ? students.filter((student) => !student.email_verified_at).length
              : nextStats.students.pendingVerification,
            newThisMonth: receivedAllStudents
              ? students.filter((student) => isInCurrentMonth(student.created_at)).length
              : nextStats.students.newThisMonth,
          },
        };
      }

      if (subscriptionsResult.status === "fulfilled") {
        const subscriptions = subscriptionsResult.value.data ?? [];
        const total = Number(subscriptionsResult.value.total ?? subscriptions.length);
        const receivedAllSubscriptions = total <= subscriptions.length;
        const now = Date.now();
        nextStats = {
          ...nextStats,
          students: {
            ...nextStats.students,
            active: receivedAllSubscriptions
              ? subscriptions.filter((subscription) => {
                  const startsAt = subscription.starts_at ? new Date(subscription.starts_at).getTime() : null;
                  const expiresAt = subscription.expires_at ? new Date(subscription.expires_at).getTime() : null;
                  return (startsAt === null || startsAt <= now) && (expiresAt === null || expiresAt > now);
                }).length
              : total,
          },
        };
      }

      if (paymentsResult.status === "fulfilled") {
        nextStats = {
          ...nextStats,
          payments: {
            ...nextStats.payments,
            pending: Number(paymentsResult.value.total ?? paymentsResult.value.data?.length ?? 0),
          },
        };
      }

      if (discountCodesResult.status === "fulfilled") {
        const codes = discountCodesResult.value.data ?? [];
        const total = Number(discountCodesResult.value.total ?? codes.length);
        if (total <= codes.length) {
          nextStats = {
            ...nextStats,
            discountCodes: {
              ...nextStats.discountCodes,
              active: codes.filter((code) => Boolean(code.is_active)).length,
            },
          };
        }
      }

      if (testimonialsResult.status === "fulfilled") {
        const testimonials = testimonialsResult.value.testimonials ?? [];
        const published = testimonials.filter((item) => Boolean(item.is_published)).length;
        nextStats = {
          ...nextStats,
          testimonials: {
            total: testimonials.length,
            published,
            pendingModeration: testimonials.length - published,
          },
        };
      }

      setDashboardStats(nextStats);
      const fallbackResults = [coursesResult, studentsResult, subscriptionsResult, paymentsResult, discountCodesResult, testimonialsResult];
      if (dashboardResult.status === "rejected" && fallbackResults.every((result) => result.status === "rejected")) {
        setError(friendlyApiError(dashboardResult.reason, "تعذر تحميل بيانات لوحة التحكم."));
      }
    }).finally(() => setLoading(false));
  }, []);

  return (
    <AdminGuard>
      <AdminLayout>
        {/* Greeting */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="mb-8"
        >
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-[var(--color-muted)] mb-2">لوحة التحكم</p>
          <h1 className="text-3xl md:text-4xl font-black text-[var(--color-fg)]" style={{ fontFamily: "var(--font-display)" }}>
            نظرة عامة على المنصة
          </h1>
        </motion.div>

        {error && <div role="alert" className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700">{error}</div>}
        {loading && <div className="mb-6 h-1.5 overflow-hidden rounded-full bg-[var(--color-subtle)]"><div className="h-full w-1/2 animate-pulse rounded-full bg-[var(--color-primary)]" /></div>}

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
          {kpis.map((kpi, i) => {
            const Icon = kpi.icon;
            return (
              <motion.div
                key={kpi.label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: i * 0.05, ease: [0.16, 1, 0.3, 1] }}
                className="bg-[var(--color-card)] border border-[var(--color-border)] rounded-2xl p-5"
              >
                <div className="flex items-start justify-between gap-2 mb-3">
                  <span className="text-xs text-[var(--color-muted)] font-bold">{kpi.label}</span>
                  <Icon size={16} strokeWidth={1.75} className={`${kpi.color} shrink-0`} />
                </div>
                <div className="text-2xl md:text-3xl font-black text-[var(--color-fg)] tabular" style={{ fontFamily: "var(--font-display)" }}>
                  {kpi.value}
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Section cards */}
        <h2 className="mb-5 text-xl md:text-2xl font-black text-[var(--color-fg)]" style={{ fontFamily: "var(--font-display)" }}>
          تفاصيل الأقسام
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-5">
          {sectionCards.map((card, i) => {
            const Icon = card.icon;
            return (
              <motion.div
                key={card.href}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.2 + i * 0.05, ease: [0.16, 1, 0.3, 1] }}
                className="bg-[var(--color-card)] border border-[var(--color-border)] rounded-2xl p-6 flex flex-col"
              >
                <div className="flex items-center gap-3 mb-5">
                  <span className="grid place-items-center w-11 h-11 rounded-xl bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
                    <Icon size={20} strokeWidth={1.75} />
                  </span>
                  <h3 className="text-lg font-black text-[var(--color-fg)]" style={{ fontFamily: "var(--font-display)" }}>
                    {card.title}
                  </h3>
                </div>

                <div className="mb-5">
                  <div className="text-xs text-[var(--color-muted)] font-bold mb-1">{card.mainMetric.label}</div>
                  <div className="text-4xl font-black text-[var(--color-fg)] tabular" style={{ fontFamily: "var(--font-display)" }}>
                    {card.mainMetric.value}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 mb-6 pt-4 border-t border-dashed border-[var(--color-border)]">
                  {card.subMetrics.map((sub) => (
                    <div key={sub.label}>
                      <div className="text-xs text-[var(--color-muted)] mb-0.5">{sub.label}</div>
                      <div className="text-lg font-black text-[var(--color-fg)] tabular" style={{ fontFamily: "var(--font-display)" }}>
                        {sub.value}
                      </div>
                    </div>
                  ))}
                </div>

                <Link
                  to={card.href}
                  className="mt-auto inline-flex items-center justify-center gap-2 h-10 w-full rounded-xl border border-[var(--color-border)] text-sm font-bold text-[var(--color-fg)] hover:bg-[var(--color-subtle)] transition-colors"
                >
                  عرض الكل
                  <ArrowLeft size={14} strokeWidth={2} />
                </Link>
              </motion.div>
            );
          })}
        </div>
      </AdminLayout>
    </AdminGuard>
  );
}
