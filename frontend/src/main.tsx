import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { getCachedSiteSettings, refreshSiteSettings } from "@/lib/site-settings";
import { initGTM } from "@/lib/analytics";

// GTM goes in BEFORE React renders, from the settings cached on the last visit (a sync
// localStorage read), so the first page view is not lost. On a first-ever visit there is no
// cache: the background refresh below loads GTM a few hundred ms later.
const cached = getCachedSiteSettings();
if (cached?.tracking_enabled && cached.gtm_container_id) {
  initGTM(cached.gtm_container_id);
}

const rootElement = document.getElementById("root")!;
// Browser extensions may inject tags into the mount node before React starts.
// Clear them so React never attempts to reconcile an injected <script> element.
rootElement.replaceChildren();

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// Keeps the cache fresh; lib/analytics.ts loads GTM or stops tracking if the answer changed.
void refreshSiteSettings();
