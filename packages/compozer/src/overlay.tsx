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
  styleEditor,
  resolveSourceChain,
  defaultSource,
}: CompozerOverlayOptions) {
  // An inline resolver can change on every render. Keep the inspector and draft mounted.
  const resolver = useRef(resolveSourceChain);
  const customResolver = !!resolveSourceChain;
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
        styleEditor,
        resolveSourceChain: customResolver
          ? (element, source) => resolver.current?.(element, source) ?? []
          : undefined,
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
      styleEditor,
      customResolver,
      defaultSource,
    ],
  );
  return null;
}
