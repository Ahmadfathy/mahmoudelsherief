import { AdminGuard } from "@/components/admin/AdminGuard";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { DiscountCodesPanel } from "@/components/admin/DiscountCodesPanel";

export default function AdminDiscountCodes() {
  return <AdminGuard><AdminLayout><DiscountCodesPanel /></AdminLayout></AdminGuard>;
}
