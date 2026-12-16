import { useEffect, useRef } from "react";
import { GTM_ID_PATTERN, SITE_SETTINGS_EVENT, getCachedSiteSettings, type PublicSettings } from "@/lib/site-settings";

declare global {
  interface Window {
    dataLayer: Record<string, unknown>[];
    __gtmLoaded?: boolean;
  }
}

// Initialize dataLayer immediately (idempotent): GTM reads whatever was pushed before it loaded.
window.dataLayer = window.dataLayer || [];

/**
 * Whether events may be pushed. Starts from the cached settings so a returning visitor's first
 * events are not delayed; `fresh` flips once this page load has the server's answer.
 */
let enabled = getCachedSiteSettings()?.tracking_enabled ?? false;
let fresh = false;
/**
 * Events fired before the server answered while the cache said "off" (or there was no cache, i.e. a
 * first visit). They are pushed if the answer is "on" and dropped otherwise, so the first page view's
 * events survive the few hundred ms before GTM is known to be wanted.
 */
const pending: Record<string, unknown>[] = [];
const MAX_PENDING = 50;

export function trackEvent(name: string, params?: Record<string, unknown>) {
  if (!window.dataLayer) return;
  const payload = { event: name, ...(params ?? {}) };
  if (enabled) {
    window.dataLayer.push(payload);
  } else if (!fresh && pending.length < MAX_PENDING) {
    pending.push(payload);
  }
}

export function initGTM(containerId: string): void {
  // The id ends up in a script URL: only a well-formed id ever gets there.
  if (!GTM_ID_PATTERN.test(containerId)) return;
  // Set a flag on window so it's not injected twice
  if (window.__gtmLoaded) return;
  window.__gtmLoaded = true;

  // Same order as Google's snippet: the gtm.start marker goes in before the script can read the queue.
  window.dataLayer.push({ "gtm.start": new Date().getTime(), event: "gtm.js" });

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(containerId)}`;
  document.head.appendChild(script);

  // No <noscript><iframe ns.html> fallback here, on purpose. It only works as static HTML for
  // visitors without JS, and this loader is JS. A <noscript> built with createElement is NOT inert:
  // Chrome loads its iframe, which would send GTM a second, "no-JS" hit for every visitor
  // (verified in headless Chrome). The id is only known at runtime, so a static tag in index.html
  // is not possible either; visitors with JS disabled are simply not tracked.
}

function applySettings(settings: PublicSettings) {
  fresh = true;
  enabled = settings.tracking_enabled;
  if (enabled && settings.gtm_container_id) initGTM(settings.gtm_container_id);
  if (enabled) window.dataLayer.push(...pending);
  pending.length = 0;
}

// Follows the background refresh (first visit, or the admin switching tracking on or off).
// Switching off takes effect for new events at once; a GTM script already loaded stays until reload.
window.addEventListener(SITE_SETTINGS_EVENT, (event) => applySettings((event as CustomEvent<PublicSettings>).detail));

/**
 * Fires `name` once per mount when the element is at least half visible, or, for a section taller
 * than two screens (where 50% of it can never be on screen), when it fills half the viewport.
 */
export function useTrackOnView<T extends Element>(name: string, params?: Record<string, unknown>) {
  const ref = useRef<T>(null);
  const fired = useRef(false);
  const paramsRef = useRef(params);
  paramsRef.current = params;

  useEffect(() => {
    const element = ref.current;
    if (!element || fired.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry?.isIntersecting) return;
        const fillsHalfTheScreen = entry.intersectionRect.height >= window.innerHeight * 0.5;
        if (entry.intersectionRatio >= 0.5 || fillsHalfTheScreen) {
          fired.current = true;
          observer.disconnect();
          trackEvent(name, paramsRef.current);
        }
      },
      { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5] }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [name]);

  return ref;
}
