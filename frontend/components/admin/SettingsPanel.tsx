import { useEffect, useState } from "react";
import { BarChart3, CheckCircle2, ExternalLink, LoaderCircle } from "lucide-react";
import { ApiError, apiRequest, friendlyApiError, getAdminToken } from "@/lib/api";
import { GTM_ID_PATTERN, refreshSiteSettings } from "@/lib/site-settings";

type AdminSettings = {
  gtm_container_id: string | null;
  tracking_enabled: boolean;
  [key: string]: unknown;
};

type FormState = { gtm_container_id: string; tracking_enabled: boolean };

function toForm(settings: AdminSettings): FormState {
  return { gtm_container_id: settings.gtm_container_id ?? "", tracking_enabled: settings.tracking_enabled === true };
}

/** Admin settings. One section for now ("التتبع والإحصائيات"); add further sections as more <section> cards. */
export function SettingsPanel() {
  const [saved, setSaved] = useState<FormState | null>(null);
  const [form, setForm] = useState<FormState>({ gtm_container_id: "", tracking_enabled: false });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    apiRequest<AdminSettings>("/admin/settings", { token: getAdminToken() })
      .then((settings) => {
        if (cancelled) return;
        setSaved(toForm(settings));
        setForm(toForm(settings));
      })
      .catch((requestError) => !cancelled && setError(friendlyApiError(requestError, "تعذر تحميل الإعدادات.")))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const trimmedId = form.gtm_container_id.trim().toUpperCase();
  const idLooksInvalid = trimmedId !== "" && !GTM_ID_PATTERN.test(trimmedId);
  const changes: Partial<Record<keyof FormState, string | boolean | null>> = {};
  if (saved && trimmedId !== saved.gtm_container_id) changes.gtm_container_id = trimmedId || null;
  if (saved && form.tracking_enabled !== saved.tracking_enabled) changes.tracking_enabled = form.tracking_enabled;
  const hasChanges = Object.keys(changes).length > 0;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!hasChanges || saving) return;
    setSaving(true);
    setError("");
    setFieldErrors({});
    try {
      const settings = await apiRequest<AdminSettings>("/admin/settings", {
        method: "PATCH",
        token: getAdminToken(),
        body: JSON.stringify({ settings: changes }),
      });
      setSaved(toForm(settings));
      setForm(toForm(settings));
      setNotice("تم حفظ الإعدادات");
      await refreshSiteSettings(); // this browser's cache follows right away
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 422 && requestError.errors) {
        const next: Record<string, string> = {};
        for (const [key, messages] of Object.entries(requestError.errors)) next[key.replace(/^settings\./, "")] = messages[0];
        setFieldErrors(next);
        if (!next.gtm_container_id && !next.tracking_enabled) setError(requestError.message);
      } else {
        setError(friendlyApiError(requestError, "تعذر حفظ الإعدادات."));
      }
    } finally {
      setSaving(false);
    }
  }

  const gtmError = fieldErrors.gtm_container_id || (idLooksInvalid ? "المعرف المفترض يكون بالشكل GTM-XXXXXXX (أحرف إنجليزية كبيرة وأرقام)." : "");

  return (
    <div className="space-y-6">
      {notice && (
        <div role="status" className="fixed start-1/2 top-5 z-[260] flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-green-200 bg-green-50 px-5 py-3 font-bold text-green-800 shadow-xl">
          <CheckCircle2 size={20} />{notice}
        </div>
      )}

      <h1 className="text-2xl font-black">الإعدادات</h1>

      {loading ? (
        <p className="flex items-center gap-2 text-[var(--color-muted)]"><LoaderCircle size={18} className="animate-spin" />جاري تحميل الإعدادات...</p>
      ) : !saved ? (
        <p className="text-sm font-bold text-red-500">{error}</p>
      ) : (
        <form onSubmit={save} noValidate className="space-y-6">
          <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-5">
            <h2 className="mb-1 flex items-center gap-2 text-lg font-black">
              <BarChart3 size={20} className="text-[var(--color-primary)]" />
              التتبع والإحصائيات
            </h2>
            <p className="mb-5 text-sm text-[var(--color-muted)]">
              اربط الموقع بـ Google Tag Manager، وبعدها تقدر تضيف Google Analytics وMeta Pixel وTikTok وأي أداة تانية من جوه GTM من غير أي تعديل في الكود.
            </p>

            <div className="space-y-5">
              <label className="block space-y-1.5 text-sm font-bold">
                <span className="block">GTM Container ID</span>
                <input
                  value={form.gtm_container_id}
                  onChange={(event) => {
                    setForm((current) => ({ ...current, gtm_container_id: event.target.value }));
                    setFieldErrors((current) => ({ ...current, gtm_container_id: "" }));
                  }}
                  placeholder="GTM-XXXXXXX"
                  dir="ltr"
                  autoComplete="off"
                  spellCheck={false}
                  aria-invalid={Boolean(gtmError)}
                  className={`h-11 w-full max-w-sm rounded-lg border bg-[var(--color-bg)] px-3 font-normal uppercase ${gtmError ? "border-red-400" : "border-[var(--color-border)]"}`}
                />
                {gtmError ? (
                  <span className="block text-sm font-bold text-red-500">{gtmError}</span>
                ) : (
                  <span className="block text-sm font-normal text-[var(--color-muted)]">
                    هتلاقيه في{" "}
                    <a href="https://tagmanager.google.com" target="_blank" rel="noopener noreferrer" className="tap-link gap-1 font-bold text-[var(--color-primary)] hover:underline" dir="ltr">
                      tagmanager.google.com <ExternalLink size={12} />
                    </a>{" "}
                    أعلى الصفحة جنب اسم الحاوية.
                  </span>
                )}
              </label>

              <div className="flex items-center justify-between gap-4 rounded-xl bg-[var(--color-subtle)] px-4 py-3">
                <div>
                  <span id="tracking-toggle-label" className="block text-sm font-bold">تفعيل التتبع</span>
                  <span className="block text-sm text-[var(--color-muted)]">
                    {form.tracking_enabled ? "التتبع شغّال على الموقع." : "التتبع متوقف، ومفيش أي سكريبت تتبع بيتحمّل."}
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={form.tracking_enabled}
                  aria-labelledby="tracking-toggle-label"
                  onClick={() => setForm((current) => ({ ...current, tracking_enabled: !current.tracking_enabled }))}
                  className={`relative h-7 w-12 shrink-0 rounded-full transition-colors before:absolute before:-inset-1.5 ${form.tracking_enabled ? "bg-[var(--color-primary)]" : "bg-[var(--color-border)]"}`}
                >
                  <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${form.tracking_enabled ? "start-6" : "start-1"}`} />
                </button>
              </div>
              {form.tracking_enabled && !trimmedId && (
                <p className="text-sm font-bold text-amber-600">التتبع مفعّل لكن مفيش GTM Container ID، فمش هيتحمّل أي سكريبت لحد ما تضيفه.</p>
              )}
            </div>
          </section>

          {error && <p className="text-sm font-bold text-red-500">{error}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={saving || !hasChanges || idLooksInvalid} className="h-11 rounded-full bg-[var(--color-primary)] px-8 font-bold text-[var(--color-on-primary)] disabled:opacity-50">
              {saving ? "جاري الحفظ..." : "حفظ"}
            </button>
          </div>
          <p className="text-sm text-[var(--color-muted)]">
            التغييرات تسري على جميع الزوار الجدد فوراً. الزوار الحاليين يستلمون التغيير في زيارتهم التالية.
          </p>
        </form>
      )}
    </div>
  );
}
