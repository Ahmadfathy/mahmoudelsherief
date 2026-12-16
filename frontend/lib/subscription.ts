import { useAuth } from "@/lib/auth-context";
import { useCourses } from "@/lib/courses-store";

/**
 * True when the logged-in student has an approved subscription to the given course.
 * False when there's no user, no slug, the user isn't a student, or the slug isn't approved.
 */
export function useHasSubscription(courseSlug?: string): boolean {
  const { user } = useAuth();
  if (!user || !courseSlug || user.role !== "student") return false;
  return user.approvedCourseSlugs.includes(courseSlug);
}

/**
 * Subscription state plus a readiness flag, to avoid flashing "not subscribed" UI while
 * auth and courses are still loading. Uses the store's `loading` flags (not `courses.length`)
 * so an empty course list can't leave the page stuck in the loading state.
 *
 * Visitors who aren't logged-in students are ready as soon as auth resolves: they can never be
 * subscribed, so there's no need to wait for courses.
 */
export function useSubscriptionStatus(courseSlug?: string): { ready: boolean; isSubscribed: boolean } {
  const { user, loading: authLoading } = useAuth();
  const { loading: coursesLoading } = useCourses();
  const isSubscribed = useHasSubscription(courseSlug);
  const needsCourses = user?.role === "student";
  const ready = !authLoading && (!needsCourses || !coursesLoading);
  return { ready, isSubscribed: ready && isSubscribed };
}

/** Subscription state for the main online course (the first course in the store). */
export function useMainCourseSubscription(): { ready: boolean; isSubscribed: boolean } {
  const { courses } = useCourses();
  return useSubscriptionStatus(courses[0]?.slug);
}
