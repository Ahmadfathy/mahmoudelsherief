import { AdminGuard } from "@/components/admin/AdminGuard";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { SettingsPanel } from "@/components/admin/SettingsPanel";

export default function AdminSettings() {
  return <AdminGuard><AdminLayout><SettingsPanel /></AdminLayout></AdminGuard>;
}
