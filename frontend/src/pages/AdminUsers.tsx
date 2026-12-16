import { useSearchParams } from "react-router-dom";
import { AdminGuard } from "@/components/admin/AdminGuard";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { UsersListPanel } from "@/components/admin/UsersListPanel";
import { SubscriptionRequestsPanel } from "@/components/admin/SubscriptionRequestsPanel";

type Tab = "subscribed" | "unsubscribed" | "requests";

const TABS: { value: Tab; label: string }[] = [
  { value: "subscribed", label: "المشتركين" },
  { value: "unsubscribed", label: "غير المشتركين" },
  { value: "requests", label: "طلبات الاشتراك" },
];

function isTab(value: string | null): value is Tab {
  return TABS.some((tab) => tab.value === value);
}

export default function AdminUsers() {
  const [searchParams, setSearchParams] = useSearchParams();
  // Active tab lives in the URL (?tab=...) so it survives refresh and can be bookmarked.
  const rawTab = searchParams.get("tab");
  const tab: Tab = isTab(rawTab) ? rawTab : "subscribed";

  function selectTab(next: Tab) {
    setSearchParams((params) => {
      params.set("tab", next);
      return params;
    }, { replace: true });
  }

  return (
    <AdminGuard>
      <AdminLayout>
        <div role="tablist" aria-label="المستخدمين" className="mb-6 flex flex-wrap gap-1 border-b border-[var(--color-border)]">
          {TABS.map((item) => {
            const active = tab === item.value;
            return (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectTab(item.value)}
                className={`-mb-px h-11 border-b-2 px-4 text-sm font-bold transition-colors ${
                  active
                    ? "border-[var(--color-primary)] text-[var(--color-primary)]"
                    : "border-transparent text-[var(--color-muted)] hover:text-[var(--color-fg)]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div role="tabpanel">
          {/* key resets search/filters when switching between the two user lists */}
          {tab === "requests" ? (
            <SubscriptionRequestsPanel />
          ) : (
            <UsersListPanel key={tab} subscriptionStatus={tab} />
          )}
        </div>
      </AdminLayout>
    </AdminGuard>
  );
}
