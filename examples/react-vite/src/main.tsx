import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "../../shared/playground.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if (import.meta.env.DEV) {
  const { mountCompozer } = await import("@alperreha/compozer/standalone");
  const { resolveSourceChain } = await import("./CallSites");
  const unmount = mountCompozer({ project: "react-vite-example", resolveSourceChain });
  import.meta.hot?.dispose(unmount);
}
