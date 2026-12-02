import { AdminGuard } from "@/components/admin/AdminGuard";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { CoursesPanel } from "@/components/admin/CoursesPanel";

export default function AdminCourses() {
  return (
    <AdminGuard>
      <AdminLayout>
      <CoursesPanel />
      </AdminLayout>
    </AdminGuard>
  );
}
