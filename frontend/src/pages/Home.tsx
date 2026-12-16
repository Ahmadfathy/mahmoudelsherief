import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { FloatingWhatsApp } from "@/components/layout/FloatingWhatsApp";
import { ScrollToTop } from "@/components/layout/ScrollToTop";
import { Hero } from "@/components/sections/Hero";
import { About } from "@/components/sections/About";
import { CourseContent } from "@/components/sections/CourseContent";
import { WhoNeedsThis } from "@/components/sections/WhoNeedsThis";
import { Testimonials } from "@/components/sections/Testimonials";
import { Contact } from "@/components/sections/Contact";
import { Features } from "@/components/sections/Features";
import { OfflineCourse } from "@/components/sections/OfflineCourse";
import { Pricing } from "@/components/sections/Pricing";
import { FAQ } from "@/components/sections/FAQ";
import { WhatsAppChannel } from "@/components/sections/WhatsAppChannel";
import { useMainCourseSubscription } from "@/lib/subscription";

export default function Home() {
  const { ready, isSubscribed: isSubscribedToMainCourse } = useMainCourseSubscription();

  return (
    <>
      <Header />
      <main>
        <Hero />
        <About />
        <WhoNeedsThis />
        <CourseContent />
        <Features />
        <WhatsAppChannel />
        <Testimonials />
        <OfflineCourse />
        {/* Hidden while loading (safer than showing then hiding) and for subscribed students */}
        {ready && !isSubscribedToMainCourse && <Pricing />}
        <FAQ />
        <Contact />
      </main>
      <Footer />
      <FloatingWhatsApp />
      <ScrollToTop />
    </>
  );
}
