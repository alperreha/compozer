import { useEffect } from "react";
import { mountCompozer } from "./runtime/mount";
import type { CompozerOverlayOptions } from "./types";

export { mountCompozer };

/** React lifecycle wrapper for the shared DOM inspector. */
export function CompozerOverlay({
  endpoint,
  openEndpoint,
  manifestEndpoint,
  project,
  storageKey,
  shortcut,
  initiallyActive,
}: CompozerOverlayOptions) {
  useEffect(
    () =>
      mountCompozer({
        endpoint,
        openEndpoint,
        manifestEndpoint,
        project,
        storageKey,
        shortcut,
        initiallyActive,
      }),
    [endpoint, openEndpoint, manifestEndpoint, project, storageKey, shortcut, initiallyActive],
  );
  return null;
}
