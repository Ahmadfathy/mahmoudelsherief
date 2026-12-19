import { useEffect, useId } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, MessageCircle, X } from "lucide-react";
import { config } from "@/lib/config";

const STR = {
  heading: "تم إرسال بيانات التحويل بنجاح",
  subtext: "هيتم مراجعة التحويل والموافقة خلال 24 ساعة كحد أقصى",
  caption: "لو عايز تتأكد من الوصول، ابعت رسالة تأكيد لمحمود:",
  cta: "ابعت رسالة على واتساب",
  closeAria: "إغلاق",
};

export const METHOD_LABELS: Record<string, string> = {
  vodafone_cash: "فودافون كاش",
  instapay: "إنستاباي",
};

export type PaymentSuccessUserData = { name: string; phone: string; email: string };
export type PaymentSuccessPaymentData = {
  methodLabel: string;
  finalAmount: number;
  senderPhone: string;
  reference?: string;
  couponCode?: string;
};

function buildMessage(u: PaymentSuccessUserData, p: PaymentSuccessPaymentData): string {
  const lines = [
    "السلام عليكم،",
    "",
    "قمت بإرسال فورم الدفع للكورس للتو.",
    "",
    "بياناتي:",
    `الاسم: ${u.name}`,
    `رقم الهاتف: ${u.phone}`,
    `البريد: ${u.email}`,
    "",
    "بيانات التحويل:",
    `الطريقة: ${p.methodLabel}`,
    `المبلغ: ${p.finalAmount} ج.م`,
    `الرقم المحوّل منه: ${p.senderPhone}`,
    `رقم العملية: ${p.reference || "لا يوجد"}`,
  ];
  if (p.couponCode) {
    lines.push(`كود الخصم: ${p.couponCode}`);
  }
  lines.push("", "برجاء التأكيد والمراجعة، شكراً.");
  return lines.join("\n");
}

type Props = {
  open: boolean;
  onClose: () => void;
  userData: PaymentSuccessUserData;
  paymentData: PaymentSuccessPaymentData;
};

export function PaymentSuccessModal({ open, onClose, userData, paymentData }: Props) {
  const id = useId();
  const url = `https://wa.me/${config.whatsappNumber}?text=${encodeURIComponent(buildMessage(userData, paymentData))}`;

  // Escape to close
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Lock body scroll while open
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  // Portal to <body> so `fixed` isn't trapped by a transformed (framer-motion) ancestor.
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          dir="rtl"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${id}-heading`}
            aria-describedby={`${id}-desc`}
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md bg-[var(--color-card)] border border-[var(--color-border)] rounded-2xl p-6 md:p-8 shadow-2xl text-center"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label={STR.closeAria}
              className="absolute top-2 end-2 grid place-items-center w-10 h-10 rounded-full text-[var(--color-muted)] hover:text-[var(--color-fg)] hover:bg-[var(--color-border)]/40 transition-colors"
            >
              <X size={18} strokeWidth={2} />
            </button>

            <span className="mx-auto mb-5 grid place-items-center w-16 h-16 md:w-20 md:h-20 rounded-full bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
              <CheckCircle2 size={36} strokeWidth={2} />
            </span>

            <h2
              id={`${id}-heading`}
              className="text-xl md:text-2xl font-black text-[var(--color-fg)] mb-2"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {STR.heading}
            </h2>
            <p id={`${id}-desc`} className="text-[var(--color-muted)] text-sm md:text-base leading-relaxed mb-6">
              {STR.subtext}
            </p>

            <div className="my-6 flex items-center gap-4">
              <div className="h-px flex-1 bg-[var(--color-border)]" />
              <span className="text-sm font-bold text-[var(--color-muted)]">أو</span>
              <div className="h-px flex-1 bg-[var(--color-border)]" />
            </div>

            <p className="text-sm md:text-base font-bold text-[var(--color-fg)] mb-4">{STR.caption}</p>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full h-12 rounded-full bg-[#25D366] hover:bg-[#1ebe5a] text-white font-bold transition-colors"
            >
              <MessageCircle size={20} strokeWidth={2.25} />
              {STR.cta}
            </a>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
