import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { apiRequest, friendlyApiError, getAdminToken } from "@/lib/api";

type SubscriptionStatus = "pending" | "approved" | "rejected";

type Subscription = {
  id: number;
  status: SubscriptionStatus;
  notes?: string | null;
  starts_at?: string | null;
  expires_at?: string | null;
  user: { id: number; name: string; email: string; phone?: string | null };
  course: { id: number; title: string; slug: string };
};

const STATUS_LABEL: Record<SubscriptionStatus, string> = {
  pending: "قيد المراجعة",
  approved: "مفعّل",
  rejected: "مرفوض",
};

const STATUS_STYLE: Record<SubscriptionStatus, string> = {
  pending: "bg-[var(--color-secondary)]/20 text-[var(--color-secondary-warm)]",
  approved: "bg-green-500/15 text-green-500",
  rejected: "bg-red-500/15 text-red-500",
};

/** Pending subscription requests only. Approving/rejecting also settles the related payment on the backend. */
export function SubscriptionRequestsPanel() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const loadSubscriptions = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiRequest<{ data: Subscription[] }>("/admin/subscriptions?status=pending", {
        token: getAdminToken(),
      });
      setSubscriptions(response.data);
    } catch (requestError) {
      setError(friendlyApiError(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSubscriptions();
  }, [loadSubscriptions]);

  async function updateStatus(subscription: Subscription, action: "approve" | "reject") {
    setBusyId(subscription.id);
    setError("");
    try {
      const body = action === "approve"
        ? { notes: "تم التفعيل من لوحة التحكم" }
        : { notes: "تم رفض طلب الاشتراك من لوحة التحكم" };
      await apiRequest(`/admin/subscriptions/${subscription.id}/${action}`, {
        method: "PATCH",
        token: getAdminToken(),
        body: JSON.stringify(body),
      });
      // The tab lists pending requests only, so a decided request leaves the list.
      // Removed after the request succeeds (not before) so a failure leaves the row in place.
      setSubscriptions((current) => current.filter((item) => item.id !== subscription.id));
    } catch (requestError) {
      setError(friendlyApiError(requestError));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      {error && <p className="text-sm text-red-500 mb-4">{error}</p>}
      {loading ? (
        <p className="text-[var(--color-muted)] text-sm">جاري تحميل طلبات الاشتراك...</p>
      ) : subscriptions.length === 0 ? (
        <p className="py-10 text-center text-sm text-[var(--color-muted)]">لا يوجد طلبات اشتراك قيد المراجعة حالياً</p>
      ) : (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-[var(--color-border)]">
                <th className="text-start font-bold px-4 py-3">الاسم</th>
                <th className="text-start font-bold px-4 py-3">الإيميل</th>
                <th className="text-start font-bold px-4 py-3">الموبايل</th>
                <th className="text-start font-bold px-4 py-3">الكورس</th>
                <th className="text-start font-bold px-4 py-3">الحالة</th>
                <th className="text-start font-bold px-4 py-3">الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              {subscriptions.map((subscription) => (
                <tr key={subscription.id} className="border-b border-[var(--color-border)] last:border-0">
                  <td className="px-4 py-3 font-bold whitespace-nowrap">{subscription.user.name}</td>
                  <td className="px-4 py-3 text-[var(--color-muted)]">{subscription.user.email}</td>
                  <td className="px-4 py-3 text-[var(--color-muted)]"><span dir="ltr">{subscription.user.phone || "—"}</span></td>
                  <td className="px-4 py-3 whitespace-nowrap">{subscription.course.title}</td>
                  <td className="px-4 py-3">
                    <span className={`text-sm font-bold px-2 py-0.5 rounded-full ${STATUS_STYLE[subscription.status]}`}>
                      {STATUS_LABEL[subscription.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {/* Only pending requests can be decided; approved/rejected are final here. */}
                    {subscription.status === "pending" ? (
                      <div className="flex gap-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={busyId === subscription.id}
                          onClick={() => void updateStatus(subscription, "approve")}
                          className="inline-flex items-center gap-1 h-10 px-3 rounded-full bg-green-600 text-white text-sm font-bold transition-opacity hover:opacity-90 disabled:opacity-50"
                        >
                          <CheckCircle2 size={13} /> تأكيد
                        </button>
                        <button
                          type="button"
                          disabled={busyId === subscription.id}
                          onClick={() => void updateStatus(subscription, "reject")}
                          className="inline-flex items-center gap-1 h-10 px-3 rounded-full bg-red-500/10 text-red-500 text-sm font-bold transition-opacity hover:opacity-80 disabled:opacity-50"
                        >
                          <XCircle size={13} /> رفض
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-[var(--color-muted)]">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
