import type { Course } from "@/lib/academy-data";

/**
 * Display prices for a course, taken from the API (the backend course row is the
 * single source of truth: change the price from the admin panel, not in code).
 * `original` is only set when there is a real discount, so the strike-through
 * price never shows the same number as the final one.
 */
export type CoursePriceDisplay = {
  original: string | null;
  final: string;
  currency: string;
  discountPercent: number;
};

const CURRENCY_LABELS: Record<string, string> = { EGP: "ج.م" };

function formatAmount(amount: number): string {
  return String(Math.round(amount));
}

export function coursePriceDisplay(course: Course | undefined): CoursePriceDisplay | null {
  if (!course) return null;
  const price = course.price ?? 0;
  const final = course.effectivePrice ?? course.discountedPrice ?? price;
  const currency = course.currency ?? "EGP";
  const hasDiscount = price > 0 && final < price;
  return {
    original: hasDiscount ? formatAmount(price) : null,
    final: formatAmount(final),
    currency: CURRENCY_LABELS[currency] ?? currency,
    discountPercent: hasDiscount ? Math.round((1 - final / price) * 100) : 0,
  };
}

export function discountBadgeLabel(price: CoursePriceDisplay | null): string {
  return price && price.discountPercent > 0 ? `خصم ${price.discountPercent}% لفترة محدودة` : "سعر الإطلاق";
}
