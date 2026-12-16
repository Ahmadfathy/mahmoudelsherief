import { AdminGuard } from "@/components/admin/AdminGuard";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { SubscribersPanel } from "@/components/admin/SubscribersPanel";

export default function AdminSubscribers() {
  return (
    <AdminGuard>
      <AdminLayout>
      <SubscribersPanel />
      </AdminLayout>
    </AdminGuard>
  );
}
