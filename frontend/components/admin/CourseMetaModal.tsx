import { useEffect, useId, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ImageUp } from "lucide-react";
import type { Course } from "@/lib/academy-data";
import { useCourses } from "@/lib/courses-store";
import { friendlyApiError } from "@/lib/api";

const inputClass =
  "w-full h-11 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]";
const labelClass = "mb-1.5 block text-sm font-bold";

/** Edit all course metadata (cover + text fields + toggles) and save in a single updateCourse call. */
export function CourseMetaModal({
  course,
  open,
  onClose,
}: {
  course: Course;
  open: boolean;
  onClose: () => void;
}) {
  const { updateCourse } = useCourses();
  const id = useId();

  const [title, setTitle] = useState(course.title);
  const [subtitle, setSubtitle] = useState(course.subtitle);
  const [price, setPrice] = useState(String(course.price ?? 0));
  const [discountedPrice, setDiscountedPrice] = useState(course.discountedPrice == null ? "" : String(course.discountedPrice));
  const [requiresSubscription, setRequiresSubscription] = useState(course.requiresSubscription);
  const [isPublished, setIsPublished] = useState(course.isPublished ?? false);
  const [instructorName, setInstructorName] = useState(course.instructor.name);
  const [instructorTitle, setInstructorTitle] = useState(course.instructor.title);
  const [instructorBio, setInstructorBio] = useState(course.instructor.bio);

  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [localCoverUrl, setLocalCoverUrl] = useState(""); // blob: URL for a newly picked file
  const coverInputRef = useRef<HTMLInputElement>(null);
  const coverPreview = localCoverUrl || course.coverImageUrl || "";

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Pull fresh values from the course each time the modal OPENS. Deliberately keyed on
  // `open` only, so a background course refresh can't wipe edits while the modal is open.
  useEffect(() => {
    if (!open) return;
    setTitle(course.title);
    setSubtitle(course.subtitle);
    setPrice(String(course.price ?? 0));
    setDiscountedPrice(course.discountedPrice == null ? "" : String(course.discountedPrice));
    setRequiresSubscription(course.requiresSubscription);
    setIsPublished(course.isPublished ?? false);
    setInstructorName(course.instructor.name);
    setInstructorTitle(course.instructor.title);
    setInstructorBio(course.instructor.bio);
    setCoverFile(null);
    setLocalCoverUrl("");
    setError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Revoke the blob URL when it's replaced or the modal unmounts
  useEffect(() => {
    if (!localCoverUrl) return;
    return () => URL.revokeObjectURL(localCoverUrl);
  }, [localCoverUrl]);

  function close() {
    if (submitting) return; // don't abandon an in-flight save
    onClose();
  }

  // Escape to close
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Lock body scroll while open
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  async function save(publish = isPublished) {
    if (!title.trim()) return;
    const numericPrice = Number(price) || 0;
    const numericDiscountedPrice = discountedPrice === "" ? null : Number(discountedPrice);
    if (numericDiscountedPrice !== null && numericDiscountedPrice >= numericPrice) {
      setError("السعر بعد الخصم يجب أن يكون أقل من السعر الأصلي.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      await updateCourse(course.id, {
        title: title.trim(),
        subtitle: subtitle.trim(),
        price: numericPrice,
        discountedPrice: numericDiscountedPrice,
        requiresSubscription: (numericDiscountedPrice ?? numericPrice) > 0 && requiresSubscription,
        isPublished: publish,
        instructor: {
          name: instructorName.trim(),
          title: instructorTitle.trim(),
          bio: instructorBio.trim(),
        },
        ...(coverFile ? { coverImageFile: coverFile } : {}),
      });
      setSubmitting(false);
      onClose();
    } catch (err) {
      setError(friendlyApiError(err, "تعذر حفظ التعديلات."));
      setSubmitting(false);
    }
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    void save();
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={close}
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
                تعديل بيانات الكورس
              </h2>
              <button
                type="button"
                onClick={close}
                aria-label="إغلاق"
                className="grid place-items-center w-10 h-10 rounded-full hover:bg-[var(--color-subtle)] transition-colors"
              >
                <X size={16} strokeWidth={1.75} />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-5">
              {/* Cover */}
              <div>
                <label htmlFor={`${id}-cover`} className="mb-2 block text-sm font-bold">صورة الغلاف (بوستر الكورس)</label>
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
                    setLocalCoverUrl(URL.createObjectURL(file)); // previous blob URL revoked by the effect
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
                <p className="mt-1 text-sm text-[var(--color-muted)]">السعر الفعلي الذي سيدفعه الطالب قبل تطبيق كود الخصم.</p>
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
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Bio */}
              <div>
                <label htmlFor={`${id}-ibio`} className="mb-2 block text-sm font-bold">نبذة عن المدرب</label>
                <textarea
                  id={`${id}-ibio`}
                  value={instructorBio}
                  onChange={(e) => setInstructorBio(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] text-sm resize-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                />
              </div>

              {/* Toggles */}
              <div className="space-y-2 pt-4 border-t border-dashed border-[var(--color-border)]">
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
                <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={isPublished}
                    onChange={(e) => setIsPublished(e.target.checked)}
                    className="w-4 h-4 accent-[var(--color-primary)]"
                  />
                  منشور للطلاب
                </label>
              </div>

              {error && <p role="alert" className="text-sm text-red-500">{error}</p>}

              {/* Footer actions */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[var(--color-border)]">
                <button
                  type="button"
                  onClick={close}
                  disabled={submitting}
                  className="h-10 px-5 rounded-full border border-[var(--color-border)] text-sm font-bold hover:bg-[var(--color-subtle)] transition-colors disabled:opacity-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting || !title.trim()}
                  className="h-10 px-6 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] text-sm font-bold hover:opacity-90 transition-opacity disabled:opacity-50"
                >
                  {submitting ? "جاري الحفظ..." : "حفظ التعديلات"}
                </button>
                {!isPublished && (
                  <button
                    type="button"
                    onClick={() => void save(true)}
                    disabled={submitting || !title.trim()}
                    className="h-10 px-6 rounded-full bg-green-600 text-white text-sm font-bold hover:bg-green-700 transition-colors disabled:opacity-50"
                  >
                    {submitting ? "جاري النشر..." : "Publish"}
                  </button>
                )}
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
