import { Link } from "react-router-dom";
import { PlayCircle } from "lucide-react";
import { courseContent, getCourseStats, toArabicDigits } from "@/lib/content";
import { Reveal } from "@/components/ui/Reveal";
import { Accordion } from "@/components/ui/Accordion";
import { useCourses } from "@/lib/courses-store";
import { useMainCourseSubscription } from "@/lib/subscription";

export function CourseContent() {
  // Heading number is derived from the sections array (content.ts highlight stays as a fallback)
  const courseStats = getCourseStats();
  const sectionsCount = courseStats.find((s) => s.label === "أقسام")?.value ?? 0;
  const highlight = sectionsCount
    ? `${toArabicDigits(sectionsCount)} أقسام`
    : courseContent.title.highlight;
  const { courses } = useCourses();
  const previewCourse = [...courses].sort((first, second) => first.sortOrder - second.sortOrder)[0];
  const previewHref = previewCourse ? `/academy/${previewCourse.slug}` : "/academy";
  const { ready, isSubscribed } = useMainCourseSubscription();
  const showPreviewCta = ready && !isSubscribed;

  return (
    <section
      id="course"
      aria-labelledby="course-heading"
      className="relative py-24 md:py-32 overflow-hidden bg-[var(--color-subtle)]"
    >
      {/* Decorative grid pattern */}
      <div
        aria-hidden
        className="absolute inset-0 opacity-[0.04] pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(var(--color-fg) 1px, transparent 1px), linear-gradient(to right, var(--color-fg) 1px, transparent 1px)",
          backgroundSize: "60px 60px",
        }}
      />

      <div className="relative max-w-7xl mx-auto px-5 md:px-8">
        {/* Section number */}
        <div
          aria-hidden
          className="section-number text-[10rem] md:text-[14rem] absolute -top-12 md:-top-20 -start-2 md:-start-4 select-none pointer-events-none leading-none"
        >
          04
        </div>

        {/* Heading */}
        <div className="relative max-w-3xl mb-12 md:mb-16">
          <Reveal>
            <div className="flex items-center gap-3 text-sm font-medium uppercase tracking-[0.2em] text-[var(--color-muted)] mb-5">
              <span className="h-px w-8 bg-[var(--color-fg)]" />
              <span>{courseContent.eyebrow}</span>
            </div>
          </Reveal>

          <Reveal delay={0.05}>
            <h2
              id="course-heading"
              className="text-display-md text-[var(--color-fg)] mb-6"
            >
              {courseContent.title.before}{" "}
              <span className="marker-yellow">
                {highlight}
              </span>{" "}
              {courseContent.title.after}
            </h2>
          </Reveal>

          <Reveal delay={0.1}>
            <p className="text-lg text-[var(--color-muted)] leading-relaxed">
              {courseContent.brief}
            </p>
          </Reveal>
        </div>



        {/* Accordion */}
        <Reveal>
          <Accordion
            items={courseContent.sections}
            defaultOpen={0}
          />
        </Reveal>

        {/* Free preview CTA — hidden for subscribed students and while loading */}
        {showPreviewCta && (
        <Reveal delay={0.2}>
          <div className="mt-12 md:mt-14 flex flex-col items-center gap-3 text-center">
            <p className="text-sm text-[var(--color-muted)]">
              عايز تجرّب قبل ما تشترك؟
            </p>
            <Link
              to={previewHref}
              className="inline-flex items-center gap-3 h-12 md:h-14 px-7 md:px-9 rounded-2xl border-2 border-[var(--color-fg)] text-[var(--color-fg)] font-bold text-base md:text-lg transition-all duration-200 hover:bg-[var(--color-fg)] hover:text-[var(--color-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-secondary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)]"
            >
              <PlayCircle size={20} strokeWidth={2} />
              معاينة الدروس المجانية
            </Link>
          </div>
        </Reveal>
        )}
      </div>
    </section>
  );
}
