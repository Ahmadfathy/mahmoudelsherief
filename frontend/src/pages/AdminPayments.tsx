import { AdminGuard } from "@/components/admin/AdminGuard";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { PaymentsPanel } from "@/components/admin/PaymentsPanel";

export default function AdminPayments() {
  return <AdminGuard><AdminLayout><PaymentsPanel /></AdminLayout></AdminGuard>;
}

