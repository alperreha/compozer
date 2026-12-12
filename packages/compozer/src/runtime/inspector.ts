import type { CompozerOverlayOptions, SourceManifest } from "../types";
import { shortcutLabel, shortcutMatches } from "./dom";
import type { Target, View } from "./view";

const attribute = "data-compozer-id";

export function createInspector(
  view: View,
  {
    shortcut = "mod+shift+c",
    manifestEndpoint = "/__compozer/manifest",
    initiallyActive,
  }: CompozerOverlayOptions,
  signal: AbortSignal,
) {
  let active = false;
  let locked = false;
  let current: Target | null = null;
  let candidate: Element | null = null;
  let revision = 0;
  let entries: SourceManifest["entries"] = {};
  let loading: Promise<void> | undefined;
  let generation = 0;

  function load() {
    if (!loading) {
      const version = generation;
      loading = fetch(manifestEndpoint, { signal, cache: "no-store" })
        .then(async (response) => {
          if (!response.ok) return;
          const manifest: SourceManifest = await response.json();
          if (generation === version && manifest.version === 1) entries = manifest.entries ?? {};
        })
        .catch(() => {
          /* An unavailable mapping is reported on selection. */
        })
        .finally(() => {
          if (generation === version) loading = undefined;
        });
    }
    return loading;
  }

  function dismiss() {
    revision++;
    locked = false;
    current = candidate = null;
    view.display(null);
    view.draft.value = "";
    view.save.disabled = true;
  }

  function setActive(value: boolean) {
    view.closeNotes();
    dismiss();
    active = value;
    view.toggle.textContent = active ? "Inspecting" : "Inspect";
    view.toggle.setAttribute("aria-pressed", String(active));
    if (active) void load();
  }

  async function inspect(element: Element, select: boolean) {
    const token = ++revision;
    const id = element.getAttribute(attribute)!;
    candidate = element;
    locked = select;
    if (entries[id]?.id !== id) {
      current = null;
      view.display(null);
      await load();
    }
    if (signal.aborted || token !== revision) return;
    const source = entries[id];
    if (!element.isConnected || element.getAttribute(attribute) !== id || source?.id !== id) {
      if (select) view.notify("Source location unavailable. Try reloading the page.");
      locked = false;
      return;
    }
    current = { element, source };
    view.display(current, select);
  }

  function onPointer(event: MouseEvent) {
    if (!active || locked) return;
    const path = event.composedPath();
    if (path.includes(view.host)) return;
    const element = path.find(
      (item): item is Element => item instanceof Element && item.hasAttribute(attribute),
    );
    if (!element) {
      if (candidate) dismiss();
      return;
    }
    const select = event.type === "click";
    if (select) {
      event.preventDefault();
      event.stopPropagation();
    } else if (
      candidate === element &&
      (!current || current.source.id === element.getAttribute(attribute))
    ) {
      return;
    }
    void inspect(element, select);
  }

  function reposition() {
    if (!current) return;
    if (!current.element.isConnected) return dismiss();
    view.position(current.element);
  }

  view.toggle.title = `Toggle inspection (${shortcutLabel(shortcut)})`;
  view.toggle.onclick = () => setActive(!active);
  view.cancel.onclick = dismiss;
  const options = { capture: true, signal };
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape" && !view.notes.hidden) {
        view.closeNotes();
        view.review.focus();
      } else if (shortcutMatches(event, shortcut)) {
        event.preventDefault();
        setActive(!active);
      } else if (event.key === "Escape" && active) {
        if (locked) dismiss();
        else setActive(false);
      }
    },
    options,
  );
  document.addEventListener("pointermove", onPointer, options);
  document.addEventListener("click", onPointer, options);
  window.addEventListener("scroll", reposition, options);
  window.addEventListener("resize", reposition, options);
  window.addEventListener(
    "compozer:refresh",
    () => {
      generation++;
      loading = undefined;
      entries = {};
      if (!locked || !current) dismiss();
      if (active) void load();
    },
    options,
  );
  setActive(initiallyActive ?? false);
  return { dismiss, selection: () => (locked ? current : null) };
}
