import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";

/** Shape of GET /settings/public. */
export type PublicSettings = {
  gtm_container_id: string | null;
  tracking_enabled: boolean;
};

const CACHE_KEY = "site-settings-cache";
/** Fired on window with the settings as `detail` each time a refresh settles (fresh, or the fallback). */
export const SITE_SETTINGS_EVENT = "site-settings-changed";
export const GTM_ID_PATTERN = /^GTM-[A-Z0-9]+$/;
const DEFAULTS: PublicSettings = { gtm_container_id: null, tracking_enabled: false };

/** Never trusts the shape: the cache lives in localStorage, where anything can be written. */
function normalize(raw: unknown): PublicSettings {
  const data = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const id = typeof data.gtm_container_id === "string" ? data.gtm_container_id.trim().toUpperCase() : "";
  return {
    gtm_container_id: GTM_ID_PATTERN.test(id) ? id : null,
    tracking_enabled: data.tracking_enabled === true || data.tracking_enabled === "true",
  };
}

function readCache(): PublicSettings | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { settings?: unknown };
    return parsed?.settings ? normalize(parsed.settings) : null;
  } catch {
    return null; // storage blocked or corrupt JSON: behave like a first visit
  }
}

let current: PublicSettings | null = readCache();
/** True once this page load has heard from the server (or given up trying). */
let settled = false;

/** Sync read for the GTM bootstrap in main.tsx. null = never fetched on this browser. */
export function getCachedSiteSettings(): PublicSettings | null {
  return current;
}

/** Fetches the public settings, updates the localStorage cache and notifies listeners. */
export async function refreshSiteSettings(): Promise<void> {
  try {
    const settings = normalize(await apiRequest<unknown>("/settings/public"));
    current = settings;
    try {
      window.localStorage.setItem(CACHE_KEY, JSON.stringify({ settings, fetched_at: Date.now() }));
    } catch {
      // Storage full or blocked: still works for this page, just not cached for the next one.
    }
  } catch {
    // Backend unreachable: keep the cached copy (or the defaults: tracking off).
  }
  settled = true;
  window.dispatchEvent(new CustomEvent<PublicSettings>(SITE_SETTINGS_EVENT, { detail: current ?? DEFAULTS }));
}

/** `ready` is false only on a first visit, until the first fetch settles. */
export function useSiteSettings(): { settings: PublicSettings; ready: boolean } {
  const [state, setState] = useState(() => ({ settings: current ?? DEFAULTS, ready: current !== null || settled }));
  useEffect(() => {
    const onChange = (event: Event) =>
      setState({ settings: (event as CustomEvent<PublicSettings>).detail, ready: true });
    window.addEventListener(SITE_SETTINGS_EVENT, onChange);
    return () => window.removeEventListener(SITE_SETTINGS_EVENT, onChange);
  }, []);
  return state;
}
