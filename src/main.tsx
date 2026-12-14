import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";

const rootElement = document.getElementById("root")!;
// Browser extensions may inject tags into the mount node before React starts.
// Clear them so React never attempts to reconcile an injected <script> element.
rootElement.replaceChildren();

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>
);
