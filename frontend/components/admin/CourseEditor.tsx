import { useEffect, useId, useState } from "react";
import { CheckCircle2, Plus, Trash2, Pencil, ChevronDown, GripVertical, ImageUp } from "lucide-react";
import type { Course } from "@/lib/academy-data";
import { useCourses } from "@/lib/courses-store";
import { LessonEditorForm } from "./LessonEditorForm";
import { CourseMetaModal } from "./CourseMetaModal";
import { ApiError, friendlyApiError } from "@/lib/api";

export function CourseEditor({ course }: { course: Course }) {
  const {
    addUnit,
    updateUnit,
    deleteUnit,
    reorderUnits,
    loadAdminCourse,
    addLesson,
    updateLesson,
    reorderLessons,
    deleteLesson,
  } = useCourses();

  const [lessonNotice, setLessonNotice] = useState("");
  const [lessonError, setLessonError] = useState("");
  const [draggedLesson, setDraggedLesson] = useState<{ unitId: string; lessonId: string } | null>(null);
  const [dragOverLessonId, setDragOverLessonId] = useState<string | null>(null);
  // Units: same native drag-and-drop as lessons. Dragging starts only from a unit's header row.
  const [draggedUnitId, setDraggedUnitId] = useState<string | null>(null);
  const [dragOverUnitId, setDragOverUnitId] = useState<string | null>(null);
  // While an order is being saved, that list can't be dragged again (no overlapping reorders).
  const [savingUnitOrder, setSavingUnitOrder] = useState(false);
  const [savingLessonOrder, setSavingLessonOrder] = useState(false);
  const [metaModalOpen, setMetaModalOpen] = useState(false);
  const id = useId();

  const [newUnitTitle, setNewUnitTitle] = useState("");
  const [openUnitId, setOpenUnitId] = useState<string | null>(null);
  const [addingLessonUnitId, setAddingLessonUnitId] = useState<string | null>(null);
  const [editingLesson, setEditingLesson] = useState<{ unitId: string; lessonId: string } | null>(
    null
  );

  useEffect(() => {
    if (!lessonNotice) return;
    const timeout = window.setTimeout(() => setLessonNotice(""), 4500);
    return () => window.clearTimeout(timeout);
  }, [lessonNotice]);

  function handleAddUnit(e: React.FormEvent) {
    e.preventDefault();
    if (!newUnitTitle.trim()) return;
    addUnit(course.id, newUnitTitle.trim());
    setNewUnitTitle("");
  }

  // Shared by units and lessons. 422 = this page's list is stale (an item added/removed in another tab):
  // reload the course so the list matches the server, then ask for the drag again.
  async function handleReorderError(error: unknown, fallback: string) {
    if (error instanceof ApiError && error.status === 422) {
      try {
        await loadAdminCourse(course.id);
        setLessonError("القائمة تحدّثت. حاول الترتيب تاني.");
        return;
      } catch {
        // Reload failed: keep the reverted list and show the server's own message below.
      }
    }
    setLessonError(friendlyApiError(error, fallback));
  }

  async function handleLessonDrop(unitId: string, targetLessonId: string) {
    const dragged = draggedLesson;
    setDraggedLesson(null);
    setDragOverLessonId(null);
    if (!dragged || dragged.unitId !== unitId || dragged.lessonId === targetLessonId || savingLessonOrder) return;

    const unit = course.units.find((item) => item.id === unitId);
    if (!unit) return;
    const lessonIds = unit.lessons.map((lesson) => lesson.id);
    const fromIndex = lessonIds.indexOf(dragged.lessonId);
    const targetIndex = lessonIds.indexOf(targetLessonId);
    if (fromIndex < 0 || targetIndex < 0) return;

    lessonIds.splice(fromIndex, 1);
    lessonIds.splice(targetIndex, 0, dragged.lessonId);
    setLessonError("");
    setSavingLessonOrder(true);
    try {
      await reorderLessons(course.id, unitId, lessonIds);
      setLessonNotice("تم حفظ ترتيب الدروس بنجاح.");
    } catch (error) {
      await handleReorderError(error, "تعذر حفظ ترتيب الدروس.");
    } finally {
      setSavingLessonOrder(false);
    }
  }

  async function handleUnitDrop(targetUnitId: string) {
    const draggedId = draggedUnitId;
    setDraggedUnitId(null);
    setDragOverUnitId(null);
    if (!draggedId || draggedId === targetUnitId || savingUnitOrder) return;

    const unitIds = course.units.map((unit) => unit.id);
    const fromIndex = unitIds.indexOf(draggedId);
    const targetIndex = unitIds.indexOf(targetUnitId);
    if (fromIndex < 0 || targetIndex < 0) return;

    unitIds.splice(fromIndex, 1);
    unitIds.splice(targetIndex, 0, draggedId);
    setLessonError("");
    setSavingUnitOrder(true);
    try {
      await reorderUnits(course.id, unitIds);
      setLessonNotice("تم حفظ ترتيب الوحدات بنجاح.");
    } catch (error) {
      await handleReorderError(error, "تعذر حفظ ترتيب الوحدات.");
    } finally {
      setSavingUnitOrder(false);
    }
  }

  const price = course.price ?? 0;
  const effectivePrice = course.effectivePrice ?? course.discountedPrice ?? price;
  const lessonsCount = course.units.reduce((n, u) => n + u.lessons.length, 0);

  return (
    <div className="space-y-5">
      {lessonNotice && (
        <div className="fixed start-1/2 top-5 z-[260] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-green-800 shadow-xl" role="status">
          <CheckCircle2 size={22} className="shrink-0" />
          <p className="text-sm font-bold">{lessonNotice}</p>
        </div>
      )}
      {lessonError && (
        <div className="fixed start-1/2 top-5 z-[260] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700 shadow-xl" role="alert">
          {lessonError}
        </div>
      )}

      {/* Split grid: units/lessons (right in RTL) + sticky info card (left in RTL) */}
      <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_320px] xl:gap-8">

      {/* MAIN area — units & lessons, wrapped in its own card to visually match the info card */}
      <div className="min-w-0">
        <div className="bg-[var(--color-card)] border border-[var(--color-border)] rounded-2xl p-5 md:p-6">
        <div className="mb-5 pb-4 border-b border-[var(--color-border)]">
          <h2 className="text-xl md:text-2xl font-black text-[var(--color-fg)]" style={{ fontFamily: "var(--font-display)" }}>
            الوحدات والدروس
          </h2>
          <p className="text-sm text-[var(--color-muted)] mt-1">
            {course.units.length} وحدة · {lessonsCount} درس
          </p>
          <p className="mt-1 text-sm text-[var(--color-muted)]">اسحب أي وحدة أو درس من علامة التحريك لتغيير الترتيب.</p>
        </div>
        <div className="space-y-2">
          {course.units.map((unit, unitIndex) => {
            const isOpen = openUnitId === unit.id;
            const isUnitDropTarget = dragOverUnitId === unit.id && draggedUnitId !== null && draggedUnitId !== unit.id;
            return (
              <div
                key={unit.id}
                // Drop target for units only: lesson drags (draggedUnitId === null) pass through untouched.
                onDragOver={(event) => {
                  if (!draggedUnitId) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  setDragOverUnitId(unit.id);
                }}
                onDrop={(event) => {
                  if (!draggedUnitId) return;
                  event.preventDefault();
                  void handleUnitDrop(unit.id);
                }}
                className={`rounded-lg border overflow-hidden transition-all ${
                  isUnitDropTarget
                    ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10"
                    : "border-[var(--color-border)] bg-[var(--color-bg)]"
                } ${draggedUnitId === unit.id ? "opacity-50" : ""}`}
              >
                <div
                  className="flex items-center gap-2 p-2.5"
                  draggable={!savingUnitOrder}
                  onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", unit.id);
                    setDraggedUnitId(unit.id);
                  }}
                  onDragEnd={() => {
                    setDraggedUnitId(null);
                    setDragOverUnitId(null);
                  }}
                >
                  <span
                    className={`flex shrink-0 items-center gap-1 text-[var(--color-muted)] ${savingUnitOrder ? "cursor-wait opacity-50" : "cursor-grab active:cursor-grabbing"}`}
                    title={savingUnitOrder ? "جاري حفظ الترتيب..." : "اسحب لتغيير ترتيب الوحدة"}
                  >
                    <GripVertical size={18} />
                    <span className="min-w-5 text-center text-xs font-bold tabular-nums">{unitIndex + 1}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setOpenUnitId(isOpen ? null : unit.id)}
                    className="flex-1 flex min-h-10 items-center justify-between gap-2 text-start"
                  >
                    <span className="text-sm font-bold">{unit.title}</span>
                    <ChevronDown
                      size={16}
                      className={`shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = prompt("عنوان الوحدة", unit.title);
                      if (next && next.trim()) updateUnit(course.id, unit.id, next.trim());
                    }}
                    aria-label="تعديل عنوان الوحدة"
                    className="grid shrink-0 place-items-center w-10 h-10 rounded-full hover:bg-[var(--color-subtle)] transition-colors"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm(`تحذف وحدة "${unit.title}" وكل دروسها؟`)) {
                        deleteUnit(course.id, unit.id);
                      }
                    }}
                    aria-label="حذف الوحدة"
                    className="grid shrink-0 place-items-center w-10 h-10 rounded-full hover:bg-red-500/10 hover:text-red-500 transition-colors"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                {isOpen && (
                  <div className="p-2.5 pt-0 space-y-2">
                    {unit.lessons.map((lesson, lessonIndex) =>
                      editingLesson?.unitId === unit.id && editingLesson.lessonId === lesson.id ? (
                        <LessonEditorForm
                          key={lesson.id}
                          initial={lesson}
                          onCancel={() => setEditingLesson(null)}
                          onSubmit={async (patch) => {
                            await updateLesson(course.id, unit.id, lesson.id, patch);
                            setLessonNotice(patch.videoFile ? "تم رفع الفيديو وتحديث الدرس بنجاح." : patch.thumbnailFile ? "تم رفع صورة الفيديو وتحديث الدرس بنجاح." : "تم تحديث الدرس بنجاح.");
                            setEditingLesson(null);
                          }}
                        />
                      ) : (
                        <div
                          key={lesson.id}
                          draggable={!savingLessonOrder}
                          onDragStart={(event) => {
                            event.dataTransfer.effectAllowed = "move";
                            event.dataTransfer.setData("text/plain", lesson.id);
                            setDraggedLesson({ unitId: unit.id, lessonId: lesson.id });
                          }}
                          onDragOver={(event) => {
                            if (draggedLesson?.unitId !== unit.id) return;
                            event.preventDefault();
                            event.dataTransfer.dropEffect = "move";
                            setDragOverLessonId(lesson.id);
                          }}
                          onDrop={(event) => {
                            event.preventDefault();
                            void handleLessonDrop(unit.id, lesson.id);
                          }}
                          onDragEnd={() => {
                            setDraggedLesson(null);
                            setDragOverLessonId(null);
                          }}
                          className={`flex items-center justify-between gap-2 rounded-md border p-2.5 text-sm transition-all ${
                            dragOverLessonId === lesson.id && draggedLesson?.lessonId !== lesson.id
                              ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10"
                              : "border-transparent bg-[var(--color-subtle)]"
                          } ${draggedLesson?.lessonId === lesson.id ? "opacity-50" : ""}`}
                        >
                          <span className="flex min-w-0 items-center gap-3">
                            <span
                              className={`flex shrink-0 items-center gap-1 text-[var(--color-muted)] ${savingLessonOrder ? "cursor-wait opacity-50" : "cursor-grab active:cursor-grabbing"}`}
                              title={savingLessonOrder ? "جاري حفظ الترتيب..." : "اسحب لتغيير الترتيب"}
                            >
                              <GripVertical size={18} />
                              <span className="min-w-5 text-center text-xs font-bold tabular-nums">{lessonIndex + 1}</span>
                            </span>
                            {lesson.thumbnailImageUrl && <img src={lesson.thumbnailImageUrl} alt="" className="h-10 w-16 shrink-0 rounded-md border border-[var(--color-border)] object-cover" />}
                            <span className="min-w-0"><span className="block truncate">{lesson.title}</span>{lesson.isPreview && <span className="mt-1 inline-flex rounded-full bg-green-500/15 px-2 py-0.5 text-sm font-bold text-green-600">درس مجاني</span>}</span>
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setEditingLesson({ unitId: unit.id, lessonId: lesson.id })}
                              aria-label="تعديل الدرس"
                              className="grid place-items-center w-10 h-10 rounded-full hover:bg-[var(--color-card)] transition-colors"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (confirm(`تحذف درس "${lesson.title}"؟`)) {
                                  deleteLesson(course.id, unit.id, lesson.id);
                                }
                              }}
                              aria-label="حذف الدرس"
                              className="grid shrink-0 place-items-center w-10 h-10 rounded-full hover:bg-red-500/10 hover:text-red-500 transition-colors"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      )
                    )}

                    {addingLessonUnitId === unit.id ? (
                      <LessonEditorForm
                        onCancel={() => setAddingLessonUnitId(null)}
                        onSubmit={async (lesson) => {
                          await addLesson(course.id, unit.id, lesson);
                          setLessonNotice(lesson.videoFile ? "تم رفع الفيديو وإضافة الدرس بنجاح." : lesson.thumbnailFile ? "تم رفع صورة الفيديو وإضافة الدرس بنجاح." : "تم إضافة الدرس بنجاح.");
                          setAddingLessonUnitId(null);
                        }}
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setAddingLessonUnitId(unit.id)}
                        className="inline-flex items-center gap-1.5 h-10 px-3 rounded-full bg-[var(--color-subtle)] text-sm font-bold hover:bg-[var(--color-border)] transition-colors"
                      >
                        <Plus size={13} />
                        إضافة درس
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <label htmlFor={`${id}-newunit`} className="mt-4 mb-1.5 block text-sm font-bold">عنوان الوحدة الجديدة</label>
        <form onSubmit={handleAddUnit} className="flex gap-2">
          <input
            id={`${id}-newunit`}
            type="text"
            value={newUnitTitle}
            onChange={(e) => setNewUnitTitle(e.target.value)}
            placeholder="عنوان وحدة جديدة"
            className="flex-1 min-w-0 h-10 px-3 text-sm rounded-md border border-[var(--color-border)] bg-[var(--color-bg)]"
          />
          <button
            type="submit"
            className="inline-flex shrink-0 items-center gap-1.5 h-10 px-3 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] text-sm font-bold hover:opacity-90 transition-opacity"
          >
            <Plus size={14} />
            إضافة وحدة
          </button>
        </form>
        </div>
      </div>

      {/* STICKY INFO CARD — read-only display + edit button */}
      <aside className="min-w-0 xl:sticky xl:top-24 xl:self-start">
        <div className="bg-[var(--color-card)] border border-[var(--color-border)] rounded-2xl overflow-hidden">
          {/* Cover thumbnail */}
          <div className="aspect-[16/9] bg-[var(--color-subtle)] relative">
            {course.coverImageUrl ? (
              <img src={course.coverImageUrl} alt={`غلاف ${course.title}`} className="w-full h-full object-cover" />
            ) : (
              <div className="grid place-items-center h-full text-[var(--color-muted)]">
                <span className="flex flex-col items-center gap-2">
                  <ImageUp size={28} strokeWidth={1.5} />
                  <span className="text-xs">لم تتم إضافة صورة للكورس</span>
                </span>
              </div>
            )}
          </div>

          <div className="p-5 space-y-4">
            {/* Status badges */}
            <div className="flex flex-wrap gap-1.5">
              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-sm font-bold ${
                course.isPublished
                  ? "bg-green-500/10 text-green-700"
                  : "bg-[var(--color-subtle)] text-[var(--color-muted)]"
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${course.isPublished ? "bg-green-600" : "bg-[var(--color-muted)]"}`} />
                {course.isPublished ? "منشور" : "غير منشور"}
              </span>
              <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-sm font-bold ${
                course.requiresSubscription
                  ? "bg-[var(--color-primary)]/10 text-[var(--color-primary)]"
                  : "bg-[var(--color-secondary)]/15 text-[var(--color-secondary)]"
              }`}>
                {course.requiresSubscription ? "يتطلب اشتراك" : "مجاني"}
              </span>
            </div>

            {/* Title */}
            <div>
              <p className="text-sm text-[var(--color-muted)] mb-1 uppercase tracking-widest">عنوان الكورس</p>
              <h3 className="text-lg font-black text-[var(--color-fg)] leading-tight" style={{ fontFamily: "var(--font-display)" }}>
                {course.title}
              </h3>
            </div>

            {/* Subtitle */}
            {course.subtitle && (
              <div>
                <p className="text-sm text-[var(--color-muted)] mb-1 uppercase tracking-widest">الوصف</p>
                <p className="text-sm text-[var(--color-fg)] leading-relaxed">{course.subtitle}</p>
              </div>
            )}

            {/* Price */}
            <div>
              <p className="text-sm text-[var(--color-muted)] mb-1 uppercase tracking-widest">السعر</p>
              <div className="flex items-baseline gap-2">
                <p className="text-2xl font-black text-[var(--color-fg)] tabular" style={{ fontFamily: "var(--font-display)" }}>
                  {effectivePrice > 0 ? `${effectivePrice.toLocaleString("ar-EG")} ج.م` : "مجاني"}
                </p>
                {course.discountedPrice != null && course.discountedPrice < price && (
                  <span className="text-sm text-[var(--color-muted)] line-through">{price.toLocaleString("ar-EG")} ج.م</span>
                )}
              </div>
            </div>

            {/* Instructor */}
            <div className="pt-4 border-t border-dashed border-[var(--color-border)]">
              <p className="text-sm text-[var(--color-muted)] mb-2 uppercase tracking-widest">المدرب</p>
              <p className="font-bold text-[var(--color-fg)]">{course.instructor.name || "—"}</p>
              {course.instructor.title && (
                <p className="text-sm text-[var(--color-muted)]">{course.instructor.title}</p>
              )}
              {course.instructor.bio && (
                <p className="text-sm text-[var(--color-muted)] leading-relaxed mt-2 line-clamp-3">
                  {course.instructor.bio}
                </p>
              )}
            </div>

            {/* Edit button */}
            <button
              type="button"
              onClick={() => setMetaModalOpen(true)}
              className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[var(--color-fg)] text-sm font-bold text-[var(--color-fg)] hover:bg-[var(--color-fg)] hover:text-[var(--color-bg)] transition-colors"
            >
              <Pencil size={14} strokeWidth={2} />
              تعديل بيانات الكورس
            </button>
          </div>
        </div>
      </aside>

      </div>

      <CourseMetaModal course={course} open={metaModalOpen} onClose={() => setMetaModalOpen(false)} />
    </div>
  );
}
