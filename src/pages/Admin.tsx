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

/**
 * DASHBOARD STATS — currently static placeholder numbers for layout review.
 *
 * TO WIRE UP BACKEND:
 * Replace this constant with a fetch from `/admin/stats` (or equivalent).
 * Expected response shape matches this object exactly — the UI reads from `dashboardStats.*`.
 *
 * Example:
 *   const [dashboardStats, setStats] = useState<DashboardStats | null>(null);
 *   useEffect(() => { apiRequest<DashboardStats>("/admin/stats", { token: getAdminToken() }).then(setStats); }, []);
 */
const dashboardStats = {
  students: {
    total: 150,
    active: 120,
    pendingVerification: 8,
    newThisMonth: 23,
  },
  courses: {
    total: 4,
    active: 3,
    totalLessons: 25,
    totalHours: 9,
  },
  payments: {
    pending: 5,
    verifiedThisMonth: 18,
    rejectedThisMonth: 2,
    totalRevenue: 120000, // EGP
  },
  discountCodes: {
    active: 3,
    usedThisMonth: 12,
    totalSavings: 15000, // EGP
  },
  testimonials: {
    total: 15,
    published: 12,
    pendingModeration: 3,
  },
};

export type DashboardStats = typeof dashboardStats;

const n = (value: number) => value.toLocaleString("ar-EG");
const egp = (value: number) => `${n(value)} ج.م`;

type Kpi = { label: string; value: string; icon: LucideIcon; color: string };

const kpis: Kpi[] = [
  { label: "إجمالي الطلاب", value: n(dashboardStats.students.total), icon: Users, color: "text-[var(--color-primary)]" },
  { label: "الاشتراكات النشطة", value: n(dashboardStats.students.active), icon: CheckCircle2, color: "text-green-600" },
  { label: "مدفوعات بانتظار المراجعة", value: n(dashboardStats.payments.pending), icon: Clock, color: "text-amber-600" },
  { label: "إجمالي الإيرادات", value: egp(dashboardStats.payments.totalRevenue), icon: Coins, color: "text-[var(--color-secondary)]" },
];

type SectionCard = {
  href: string;
  title: string;
  icon: LucideIcon;
  mainMetric: { label: string; value: string };
  subMetrics: { label: string; value: string }[];
};

const sectionCards: SectionCard[] = [
  {
    href: "/admin/subscribers",
    title: "الطلاب",
    icon: Users,
    mainMetric: { label: "إجمالي الطلاب", value: n(dashboardStats.students.total) },
    subMetrics: [
      { label: "جدد هذا الشهر", value: `+${n(dashboardStats.students.newThisMonth)}` },
      { label: "بانتظار التفعيل", value: n(dashboardStats.students.pendingVerification) },
    ],
  },
  {
    href: "/admin/courses",
    title: "الكورسات",
    icon: BookOpen,
    mainMetric: { label: "إجمالي الكورسات", value: n(dashboardStats.courses.total) },
    subMetrics: [
      { label: "نشطة", value: n(dashboardStats.courses.active) },
      { label: "إجمالي الدروس", value: n(dashboardStats.courses.totalLessons) },
    ],
  },
  {
    href: "/admin/payments",
    title: "المدفوعات",
    icon: CreditCard,
    mainMetric: { label: "بانتظار المراجعة", value: n(dashboardStats.payments.pending) },
    subMetrics: [
      { label: "مقبولة هذا الشهر", value: n(dashboardStats.payments.verifiedThisMonth) },
      { label: "مرفوضة", value: n(dashboardStats.payments.rejectedThisMonth) },
    ],
  },
  {
    href: "/admin/discount-codes",
    title: "أكواد الخصم",
    icon: Tag,
    mainMetric: { label: "أكواد نشطة", value: n(dashboardStats.discountCodes.active) },
    subMetrics: [
      { label: "استخدامات الشهر", value: n(dashboardStats.discountCodes.usedThisMonth) },
      { label: "إجمالي الخصومات", value: egp(dashboardStats.discountCodes.totalSavings) },
    ],
  },
  {
    href: "/admin/testimonials",
    title: "آراء العملاء",
    icon: MessageSquareQuote,
    mainMetric: { label: "إجمالي الآراء", value: n(dashboardStats.testimonials.total) },
    subMetrics: [
      { label: "منشورة", value: n(dashboardStats.testimonials.published) },
      { label: "بانتظار المراجعة", value: n(dashboardStats.testimonials.pendingModeration) },
    ],
  },
];

export default function Admin() {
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
