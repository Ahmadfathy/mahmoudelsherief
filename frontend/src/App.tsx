import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { AuthProvider } from "@/lib/auth-context";
import { AuthModalProvider } from "@/lib/auth-modal-context";
import { CoursesProvider } from "@/lib/courses-store";
import Home from "./pages/Home";
import Payment from "./pages/Payment";
import Academy from "./pages/Academy";
import CourseDetail from "./pages/CourseDetail";
import Subscribe from "./pages/Subscribe";
import SubscriptionEntry from "./pages/SubscriptionEntry";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Privacy from "./pages/Privacy";
import Terms from "./pages/Terms";
import StudentDashboard from "./pages/StudentDashboard";
import Admin from "./pages/Admin";
import AdminLogin from "./pages/AdminLogin";
import AdminUsers from "./pages/AdminUsers";
import AdminCourses from "./pages/AdminCourses";
import AdminCourseEdit from "./pages/AdminCourseEdit";
import AdminPayments from "./pages/AdminPayments";
import AdminDiscountCodes from "./pages/AdminDiscountCodes";
import AdminTestimonials from "./pages/AdminTestimonials";
import AdminSettings from "./pages/AdminSettings";
import StudentProfile from "./pages/StudentProfile";
import AdminProfile from "./pages/AdminProfile";
import ErrorPage from "./pages/ErrorPage";

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <CoursesProvider>
          <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <AuthModalProvider>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/payment" element={<Payment />} />
                <Route path="/subscribe" element={<SubscriptionEntry />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="/dashboard" element={<StudentDashboard />} />
                <Route path="/profile" element={<StudentProfile />} />
                <Route path="/academy" element={<Academy />} />
                <Route path="/academy/subscribe" element={<Subscribe />} />
                <Route path="/academy/:slug" element={<CourseDetail />} />
                <Route path="/admin/login" element={<AdminLogin />} />
                <Route path="/admin" element={<Admin />} />
                <Route path="/admin/users" element={<AdminUsers />} />
                {/* Old URL kept working after the page was renamed */}
                <Route path="/admin/subscribers" element={<Navigate to="/admin/users" replace />} />
                <Route path="/admin/courses" element={<AdminCourses />} />
                <Route path="/admin/courses/:courseId" element={<AdminCourseEdit />} />
                <Route path="/admin/payments" element={<AdminPayments />} />
                <Route path="/admin/discount-codes" element={<AdminDiscountCodes />} />
                <Route path="/admin/testimonials" element={<AdminTestimonials />} />
                <Route path="/admin/settings" element={<AdminSettings />} />
                <Route path="/admin/profile" element={<AdminProfile />} />
                <Route path="*" element={<ErrorPage code={404} />} />
              </Routes>
            </AuthModalProvider>
          </BrowserRouter>
        </CoursesProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
