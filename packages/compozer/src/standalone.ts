import { mountCompozer as mountReactOverlay } from "./overlay";
import type { CompozerOverlayOptions } from "./types";

export function mountCompozer(options: CompozerOverlayOptions = {}): () => void {
  return mountReactOverlay(options);
}

export function autoMountCompozer(options: CompozerOverlayOptions = {}): () => void {
  let unmount: (() => void) | undefined;
  const start = () => {
    if (!unmount && !document.querySelector("rehash-compozer")) {
      unmount = mountCompozer(options);
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }

  return () => {
    document.removeEventListener("DOMContentLoaded", start);
    unmount?.();
  };
}

export type {
  CompozerFeedback,
  CompozerFramework,
  CompozerOverlayOptions,
  ElementSnapshot,
  FeedbackBatch,
  FeedbackStatus,
  FeedbackStore,
  SourceLocation,
  SourceManifest,
  SourceManifestEntry,
} from "./types";
