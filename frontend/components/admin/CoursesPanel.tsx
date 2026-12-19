import { useEffect, useId, useRef, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, Plus, Trash2, X, ImageUp } from "lucide-react";
import { useCourses } from "@/lib/courses-store";

const inputClass =
  "w-full h-11 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]";
const labelClass = "mb-1.5 block text-sm font-bold";

export function CoursesPanel() {
  const { courses, addCourse, updateCourse, deleteCourse, loadAdminCourses } = useCourses();
  const navigate = useNavigate();
  const [showAddForm, setShowAddForm] = useState(false);

  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [instructorName, setInstructorName] = useState("");
  const [instructorTitle, setInstructorTitle] = useState("");
  const [instructorBio, setInstructorBio] = useState("");
  const [requiresSubscription, setRequiresSubscription] = useState(true);
  const [price, setPrice] = useState("1999");
  const [discountedPrice, setDiscountedPrice] = useState("");
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState("");
  const coverInputRef = useRef<HTMLInputElement>(null);
  const id = useId();

  useEffect(() => {
    loadAdminCourses().catch(() => setError("تعذر تحميل الكورسات.")).finally(() => setLoading(false));
  }, []);

  // Free the object URL when the preview changes or the panel unmounts
  useEffect(() => {
    if (!coverPreview) return;
    return () => URL.revokeObjectURL(coverPreview);
  }, [coverPreview]);

  function closeModal() {
    if (submitting) return; // don't abandon an in-flight create
    setShowAddForm(false);
    setFormError("");
  }

  // Close on Escape
  useEffect(() => {
    if (!showAddForm) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeModal();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showAddForm, submitting]);

  // Lock body scroll while the modal is open
  useEffect(() => {
    if (!showAddForm) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [showAddForm]);

  function resetForm() {
    setTitle("");
    setSubtitle("");
    setInstructorName("");
    setInstructorTitle("");
    setInstructorBio("");
    setRequiresSubscription(true);
    setPrice("1999");
    setDiscountedPrice("");
    setCoverFile(null);
    setCoverPreview("");
    setFormError("");
  }

  async function createCourse(publish: boolean) {
    if (!title.trim()) return;
    const numericPrice = Number(price) || 0;
    const numericDiscountedPrice = discountedPrice === "" ? null : Number(discountedPrice);
    if (numericDiscountedPrice !== null && numericDiscountedPrice >= numericPrice) {
      setFormError("السعر بعد الخصم يجب أن يكون أقل من السعر الأصلي.");
      return;
    }
    setFormError("");
    setError("");
    setSubmitting(true);

    let course;
    try {
      course = await addCourse({
        title: title.trim(),
        subtitle: subtitle.trim(),
        requiresSubscription: (numericDiscountedPrice ?? numericPrice) > 0 && requiresSubscription,
        instructorName: instructorName.trim(),
        instructorTitle: instructorTitle.trim(),
        instructorBio: instructorBio.trim(),
        price: numericPrice,
        discountedPrice: numericDiscountedPrice,
        isPublished: publish,
      });
    } catch {
      setFormError("تعذر إضافة الكورس.");
      setSubmitting(false);
      return;
    }

    // Upload the cover (if any) right after creation
    let coverFailed = false;
    if (coverFile) {
      try {
        await updateCourse(course.id, { coverImageFile: coverFile });
      } catch {
        coverFailed = true;
      }
    }

    setSubmitting(false);
    setShowAddForm(false);
    resetForm();

    if (coverFailed) {
      // Stay on the list so the message is visible; the course itself was created.
      setError(`تم إنشاء كورس "${course.title}" لكن تعذر رفع صورة الغلاف. ارفعها من صفحة تعديل الكورس.`);
      return;
    }
    navigate(`/admin/courses/${course.id}`);
  }

  function handleAddCourse(e: React.FormEvent) {
    e.preventDefault();
    void createCourse(false);
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <p className="text-sm text-[var(--color-muted)]">{courses.length} كورس</p>
        <button
          type="button"
          onClick={() => setShowAddForm(true)}
          className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] text-sm font-bold hover:opacity-90 transition-opacity"
        >
          <Plus size={15} />
          كورس جديد
        </button>
      </div>

      {loading && <p className="text-sm text-[var(--color-muted)] mb-4">جاري التحميل...</p>}
      {error && <p className="text-sm text-red-500 mb-4">{error}</p>}

      <AnimatePresence>
        {showAddForm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeModal}
            className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby={`${id}-heading`}
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl my-10 bg-[var(--color-card)] border border-[var(--color-border)] rounded-2xl shadow-2xl"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--color-border)]">
                <h2 id={`${id}-heading`} className="text-lg font-bold" style={{ fontFamily: "var(--font-display)" }}>
                  إضافة كورس جديد
                </h2>
                <button
                  type="button"
                  onClick={closeModal}
                  aria-label="إغلاق"
                  className="grid place-items-center w-10 h-10 rounded-full hover:bg-[var(--color-subtle)] transition-colors"
                >
                  <X size={16} strokeWidth={1.75} />
                </button>
              </div>

              <form onSubmit={handleAddCourse} className="p-6 space-y-5">
                {/* Cover upload */}
                <div>
                  <label htmlFor={`${id}-cover`} className="mb-2 block text-sm font-bold">
                    صورة الغلاف (بوستر الكورس)
                  </label>
                  <button
                    type="button"
                    onClick={() => coverInputRef.current?.click()}
                    className="relative w-full overflow-hidden rounded-xl border-2 border-dashed border-[var(--color-border)] bg-[var(--color-bg)] aspect-[16/7] grid place-items-center hover:border-[var(--color-primary)] transition-colors"
                  >
                    {coverPreview ? (
                      <>
                        <img src={coverPreview} alt="معاينة الغلاف" className="absolute inset-0 w-full h-full object-cover" />
                        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3">
                          <span className="block text-sm text-white text-center">اضغط لتغيير الصورة</span>
                        </span>
                      </>
                    ) : (
                      <span className="flex flex-col items-center gap-2 text-[var(--color-muted)]">
                        <ImageUp size={28} strokeWidth={1.5} />
                        <span className="text-sm font-bold">اضغط لرفع صورة الغلاف</span>
                        <span className="text-xs">JPG, PNG, أو WEBP · الحجم الأمثل 16:7</span>
                      </span>
                    )}
                  </button>
                  <input
                    id={`${id}-cover`}
                    ref={coverInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = ""; // allow re-selecting the same file
                      if (!file) return;
                      setCoverFile(file);
                      setCoverPreview(URL.createObjectURL(file)); // previous URL revoked by the effect
                    }}
                    className="sr-only"
                  />
                </div>

                {/* Title */}
                <div>
                  <label htmlFor={`${id}-title`} className={labelClass}>
                    عنوان الكورس <span className="text-red-500">*</span>
                  </label>
                  <input
                    id={`${id}-title`}
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="مثال: التصوير بالموبايل من الصفر"
                    required
                    className={inputClass}
                  />
                </div>

                {/* Price */}
                <div>
                  <label htmlFor={`${id}-price`} className={labelClass}>السعر بالجنيه المصري</label>
                  <input
                    id={`${id}-price`}
                    type="number"
                    min="0"
                    value={price}
                    onChange={(e) => {
                      setPrice(e.target.value);
                      if (Number(e.target.value) <= 0) setRequiresSubscription(false);
                    }}
                    placeholder="0 لجعل الكورس مجاني"
                    className={inputClass}
                  />
                </div>

                {/* Discounted price */}
                <div>
                  <label htmlFor={`${id}-discounted-price`} className={labelClass}>السعر بعد الخصم</label>
                  <input
                    id={`${id}-discounted-price`}
                    type="number"
                    min="0"
                    max={Math.max(0, (Number(price) || 0) - 0.01)}
                    step="0.01"
                    value={discountedPrice}
                    onChange={(e) => {
                      setDiscountedPrice(e.target.value);
                      if (e.target.value !== "" && Number(e.target.value) <= 0) setRequiresSubscription(false);
                    }}
                    placeholder="اختياري — اتركه فارغًا بدون خصم"
                    className={inputClass}
                  />
                  <p className="mt-1 text-sm text-[var(--color-muted)]">يجب أن يكون أقل من السعر الأصلي، وهو السعر الذي سيدفعه الطالب.</p>
                </div>

                {/* Subtitle */}
                <div>
                  <label htmlFor={`${id}-subtitle`} className={labelClass}>وصف مختصر</label>
                  <input
                    id={`${id}-subtitle`}
                    type="text"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="سطر واحد يظهر تحت عنوان الكورس"
                    className={inputClass}
                  />
                </div>

                {/* Instructor name + title */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor={`${id}-iname`} className={labelClass}>اسم المدرب</label>
                    <input
                      id={`${id}-iname`}
                      type="text"
                      value={instructorName}
                      onChange={(e) => setInstructorName(e.target.value)}
                      placeholder="مثال: محمود الشريف"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor={`${id}-ititle`} className={labelClass}>لقب المدرب</label>
                    <input
                      id={`${id}-ititle`}
                      type="text"
                      value={instructorTitle}
                      onChange={(e) => setInstructorTitle(e.target.value)}
                      placeholder="مثال: مصور محترف"
                      className={inputClass}
                    />
                  </div>
                </div>

                {/* Instructor bio */}
                <div>
                  <label htmlFor={`${id}-ibio`} className="mb-2 block text-sm font-bold">نبذة عن المدرب</label>
                  <textarea
                    id={`${id}-ibio`}
                    value={instructorBio}
                    onChange={(e) => setInstructorBio(e.target.value)}
                    placeholder="سطرين أو تلاتة عن خبرة المدرب"
                    rows={3}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] text-sm resize-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                  />
                </div>

                {/* Requires subscription */}
                <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={requiresSubscription}
                    disabled={(discountedPrice === "" ? Number(price) : Number(discountedPrice)) <= 0}
                    onChange={(e) => setRequiresSubscription(e.target.checked)}
                    className="w-4 h-4 accent-[var(--color-primary)]"
                  />
                  {(discountedPrice === "" ? Number(price) : Number(discountedPrice)) <= 0 ? "مجاني تلقائيًا — لا يحتاج اشتراك" : "يتطلب اشتراك مفعّل"}
                </label>

                {formError && <p role="alert" className="text-sm text-red-500">{formError}</p>}

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-dashed border-[var(--color-border)]">
                  <button
                    type="button"
                    onClick={closeModal}
                    disabled={submitting}
                    className="h-10 px-5 rounded-full border border-[var(--color-border)] text-sm font-bold hover:bg-[var(--color-subtle)] transition-colors disabled:opacity-50"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="h-10 px-6 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] text-sm font-bold hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    {submitting ? (coverFile ? "جاري الإضافة ورفع الغلاف..." : "جاري الإضافة...") : "حفظ كمسودة"}
                  </button>
                  <button
                    type="button"
                    disabled={submitting || !title.trim()}
                    onClick={() => void createCourse(true)}
                    className="h-10 px-6 rounded-full bg-green-600 text-white text-sm font-bold hover:bg-green-700 transition-colors disabled:opacity-50"
                  >
                    {submitting ? "جاري النشر..." : "Publish"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="space-y-3">
        {courses.map((course) => (
          <div
            key={course.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4"
          >
            <Link
              to={`/admin/courses/${course.id}`}
              className="flex-1 flex items-center justify-between gap-3"
            >
              <div>
                <p className="font-bold">{course.title}</p>
                <p className="text-sm text-[var(--color-muted)]">
                  {course.units.length || course.unitsCount || 0} وحدة ·{" "}
                  {course.units.length ? course.units.reduce((n, u) => n + u.lessons.length, 0) : course.lessonsCount || 0} درس ·{" "}
                  {course.requiresSubscription ? "يتطلب اشتراك" : "مجاني"}
                </p>
              </div>
              <ChevronLeft size={18} className="shrink-0 flip-rtl text-[var(--color-muted)]" />
            </Link>
            <button
              type="button"
              onClick={() => {
                if (confirm(`تحذف كورس "${course.title}" بالكامل؟`)) {
                  void deleteCourse(course.id).catch(() => setError("تعذر حذف الكورس."));
                }
              }}
              aria-label="حذف الكورس"
              className="grid place-items-center w-10 h-10 rounded-full text-[var(--color-muted)] hover:bg-red-500/10 hover:text-red-500 transition-colors shrink-0"
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
