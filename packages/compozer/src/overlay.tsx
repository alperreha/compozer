import { useEffect, useRef } from "react";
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
  resolveSourceChain,
  defaultSource,
}: CompozerOverlayOptions) {
  // An inline resolver can change on every render. Keep the inspector and draft mounted.
  const resolver = useRef(resolveSourceChain);
  useEffect(() => {
    resolver.current = resolveSourceChain;
  }, [resolveSourceChain]);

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
        resolveSourceChain: (element, source) => resolver.current?.(element, source) ?? [],
        defaultSource,
      }),
    [
      endpoint,
      openEndpoint,
      manifestEndpoint,
      project,
      storageKey,
      shortcut,
      initiallyActive,
      defaultSource,
    ],
  );
  return null;
}
