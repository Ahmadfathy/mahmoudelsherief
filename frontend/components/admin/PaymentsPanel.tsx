import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Download, FileText, Loader2, X } from "lucide-react";
import { apiDownload, apiRequest, friendlyApiError, getAdminToken } from "@/lib/api";

type PaymentStatus = "pending" | "verified" | "rejected";
type Payment = {
  id: number;
  method: "vodafone_cash" | "instapay";
  amount: string;
  original_amount?: string | null;
  discount_amount?: string | null;
  currency: string;
  sender_phone?: string | null;
  transaction_reference?: string | null;
  receipt_path?: string | null;
  status: PaymentStatus;
  created_at?: string;
  user: { name: string; email: string; phone?: string | null };
  course: { title: string; slug: string };
  discount_code?: { code: string; type: string; value: string } | null;
};

const labels: Record<PaymentStatus, string> = {
  pending: "قيد المراجعة",
  verified: "تم التأكيد",
  rejected: "مرفوض",
};

const STATUS_STYLE: Record<PaymentStatus, string> = {
  pending: "bg-[var(--color-secondary)]/20 text-[var(--color-secondary-warm)]",
  verified: "bg-green-500/15 text-green-600",
  rejected: "bg-red-500/15 text-red-500",
};

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

/** Full-size receipt viewer. Closes on backdrop click or Escape. */
function ReceiptLightbox({ src, onClose }: { src: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="صورة الإيصال"
      onClick={onClose}
      className="fixed inset-0 z-[100] grid place-items-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="إغلاق"
        className="absolute top-4 end-4 grid h-10 w-10 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"
      >
        <X size={20} />
      </button>
      <img
        src={src}
        alt="إيصال الدفع"
        onClick={(event) => event.stopPropagation()}
        className="max-h-[90vh] max-w-full rounded-lg bg-white object-contain shadow-2xl"
      />
    </div>,
    document.body,
  );
}

/**
 * Receipt thumbnail + download. The file is fetched through the authenticated admin endpoint
 * (same source as the download) and shown from a local object URL.
 */
function ReceiptCell({ payment }: { payment: Payment }) {
  const [file, setFile] = useState<{ url: string; type: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    const token = getAdminToken();
    if (!payment.receipt_path || !token) return;
    let url = "";
    let cancelled = false;
    apiDownload(`/admin/payments/${payment.id}/receipt`, token)
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setFile({ url, type: blob.type });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [payment.id, payment.receipt_path]);

  if (!payment.receipt_path) {
    return <span className="text-xs text-[var(--color-muted)]">لا يوجد إيصال</span>;
  }
  if (failed) {
    return <span className="text-xs text-red-500">تعذر تحميل الإيصال</span>;
  }
  if (!file) {
    return (
      <span className="grid h-[60px] w-[60px] place-items-center rounded-lg bg-[var(--color-subtle)]">
        <Loader2 size={16} className="animate-spin text-[var(--color-muted)]" />
      </span>
    );
  }

  const isImage = file.type.startsWith("image/");
  const extension = EXTENSIONS[file.type] ?? file.type.split("/")[1] ?? "bin";

  return (
    <div className="flex items-center gap-2">
      {isImage ? (
        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          aria-label="عرض الإيصال"
          className="h-[60px] w-[60px] shrink-0 overflow-hidden rounded-lg border border-[var(--color-border)] bg-white transition-opacity hover:opacity-80"
        >
          <img src={file.url} alt="" className="h-full w-full object-cover" />
        </button>
      ) : (
        <a
          href={file.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="فتح الإيصال"
          className="grid h-[60px] w-[60px] shrink-0 place-items-center rounded-lg border border-[var(--color-border)] bg-[var(--color-subtle)] text-[var(--color-muted)] hover:text-[var(--color-fg)]"
        >
          <FileText size={22} />
        </a>
      )}
      <a
        href={file.url}
        download={`receipt-${payment.id}.${extension}`}
        title="تحميل الإيصال"
        aria-label="تحميل الإيصال"
        className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--color-subtle)] transition-colors hover:bg-[var(--color-border)]"
      >
        <Download size={15} />
      </a>
      {lightboxOpen && <ReceiptLightbox src={file.url} onClose={() => setLightboxOpen(false)} />}
    </div>
  );
}

/** View-only list of payments. Access is granted from the subscription requests tab. */
export function PaymentsPanel() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [filter, setFilter] = useState<PaymentStatus | "all">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const query = filter === "all" ? "" : `?status=${filter}`;
      const response = await apiRequest<{ data: Payment[] }>(`/admin/payments${query}`, {
        token: getAdminToken(),
      });
      setPayments(response.data);
    } catch (requestError) {
      setError(friendlyApiError(requestError));
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { void load(); }, [load]);

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-5">
        {(["all", "pending", "verified", "rejected"] as const).map((item) => (
          <button key={item} onClick={() => setFilter(item)} className={`h-10 px-4 rounded-full text-sm font-bold ${filter === item ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]" : "bg-[var(--color-subtle)]"}`}>
            {item === "all" ? "الكل" : labels[item]}
          </button>
        ))}
      </div>
      {error && <p className="text-sm text-red-500 mb-4">{error}</p>}
      {loading ? <p>جاري التحميل...</p> : payments.length === 0 ? <p className="text-[var(--color-muted)]">لا توجد مدفوعات.</p> : (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-[var(--color-border)]">
              <th className="text-start p-3">الطالب</th><th className="text-start p-3">الكورس</th><th className="text-start p-3">المبلغ</th><th className="text-start p-3">الطريقة</th><th className="text-start p-3">الرقم المحوّل منه</th><th className="text-start p-3">رقم العملية</th><th className="text-start p-3">التاريخ</th><th className="text-start p-3">الحالة</th><th className="text-start p-3">الإيصال</th>
            </tr></thead>
            <tbody>{payments.map((payment) => (
              <tr key={payment.id} className="border-b border-[var(--color-border)] last:border-0">
                <td className="p-3"><p className="font-bold">{payment.user.name}</p><p className="text-sm text-[var(--color-muted)]">{payment.user.email}</p></td>
                <td className="p-3">{payment.course.title}</td>
                <td className="p-3 whitespace-nowrap">
                  <p className="font-bold">{Number(payment.amount).toLocaleString("ar-EG")} {payment.currency}</p>
                  {Number(payment.discount_amount ?? 0) > 0 && <p className="text-sm text-green-600">خصم {Number(payment.discount_amount).toLocaleString("ar-EG")} — {payment.discount_code?.code}</p>}
                  {Number(payment.discount_amount ?? 0) > 0 && <p className="text-sm text-[var(--color-muted)] line-through">{Number(payment.original_amount).toLocaleString("ar-EG")}</p>}
                </td>
                <td className="p-3 whitespace-nowrap">{payment.method === "instapay" ? "InstaPay" : "Vodafone Cash"}</td>
                <td className="p-3" dir="ltr">{payment.sender_phone || "—"}</td>
                <td className="p-3" dir="ltr">{payment.transaction_reference || "—"}</td>
                <td className="p-3 whitespace-nowrap text-[var(--color-muted)]">{payment.created_at ? new Date(payment.created_at).toLocaleDateString("ar-EG") : "—"}</td>
                <td className="p-3"><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-sm font-bold ${STATUS_STYLE[payment.status]}`}>{labels[payment.status]}</span></td>
                <td className="p-3"><ReceiptCell payment={payment} /></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
