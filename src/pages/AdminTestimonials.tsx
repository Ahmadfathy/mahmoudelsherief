import { AdminGuard } from "@/components/admin/AdminGuard";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { TestimonialsPanel } from "@/components/admin/TestimonialsPanel";

export default function AdminTestimonials() {
  return <AdminGuard><AdminLayout><TestimonialsPanel /></AdminLayout></AdminGuard>;
}
