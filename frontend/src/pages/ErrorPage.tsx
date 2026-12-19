import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

export type ErrorCode = 403 | 404 | 419 | 429 | 500 | 503;

/** Default Arabic copy per status code. Keep in sync with backend/resources/views/errors/*. */
export const ERROR_CONTENT: Record<ErrorCode, { title: string; message: string }> = {
  403: { title: "غير مصرح لك", message: "ليس لديك صلاحية للوصول إلى هذه الصفحة." },
  404: { title: "الصفحة غير موجودة", message: "لم نتمكن من العثور على الصفحة التي تبحث عنها." },
  419: { title: "انتهت الجلسة", message: "انتهت جلستك، سجّل الدخول مرة أخرى." },
  429: { title: "طلبات كثيرة", message: "قمت بإرسال طلبات كثيرة في وقت قصير، حاول مرة أخرى بعد قليل." },
  500: { title: "حدث خطأ غير متوقع", message: "حصل خطأ في الخادم، نعمل على إصلاحه، حاول مرة أخرى لاحقاً." },
  503: { title: "الخدمة غير متاحة", message: "الموقع تحت الصيانة حالياً، سنعود قريباً." },
};

type ErrorPageProps = {
  code: ErrorCode;
  /** Defaults to the standard copy for `code`. */
  title?: string;
  message?: string;
  showHomeLink?: boolean;
};

export default function ErrorPage({ code, title, message, showHomeLink = true }: ErrorPageProps) {
  const heading = title ?? ERROR_CONTENT[code].title;
  const body = message ?? ERROR_CONTENT[code].message;

  // A client-rendered error page can't send a real status code, so keep it out of search results.
  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${heading} | محمود الشريف`;
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex";
    document.head.appendChild(robots);
    return () => {
      document.title = previousTitle;
      robots.remove();
    };
  }, [heading]);

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[var(--color-bg)] flex items-center justify-center px-5 py-16"
      aria-labelledby="error-title"
    >
      <div className="mx-auto max-w-md text-center">
        <p
          aria-hidden
          className="text-[7rem] md:text-[9rem] font-black leading-none text-[var(--color-secondary)] tabular select-none"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {code}
        </p>
        <h1
          id="error-title"
          className="mt-4 text-2xl md:text-3xl font-black text-[var(--color-fg)]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {heading}
        </h1>
        <p className="mt-3 text-[var(--color-muted)] leading-relaxed">{body}</p>
        {showHomeLink && (
          <Link
            to="/"
            className="mt-8 inline-flex items-center justify-center gap-2 h-12 px-8 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] font-bold transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-secondary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)]"
          >
            العودة إلى الصفحة الرئيسية
            <ArrowLeft size={18} strokeWidth={2.5} />
          </Link>
        )}
      </div>
    </main>
  );
}
