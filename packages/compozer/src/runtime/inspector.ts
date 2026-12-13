import type {
  CompozerFeedback,
  CompozerOverlayOptions,
  SourceLocation,
  SourceManifest,
} from "../types";
import { shortcutLabel, shortcutMatches } from "./dom";
import { resolveReactSourceChain } from "../react-owners";
import { sourceChoices } from "./sources";
import type { Target, View } from "./view";

const attribute = "data-compozer-id";

interface Selection extends Pick<CompozerFeedback, "source" | "sourceKind"> {
  element: Element;
}

export function createInspector(
  view: View,
  {
    shortcut = "mod+shift+c",
    manifestEndpoint = "/__compozer/manifest",
    initiallyActive,
    resolveSourceChain,
    defaultSource = "definition",
  }: CompozerOverlayOptions,
  signal: AbortSignal,
) {
  let active = false;
  let locked = false;
  let current: Target | null = null;
  let choices: SourceLocation[] = [];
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
    choices = [];
    view.display(null);
    view.draft.value = "";
    view.save.disabled = true;
  }

  function selection(): Selection | null {
    if (!locked || !current) return null;
    const index = view.sourceSelect.selectedIndex;
    if (index < 0) return current;
    return {
      element: current.element,
      source: choices[index],
      sourceKind: index === 0 ? "definition" : "call-site",
    };
  }

  function updateSource() {
    const target = selection();
    if (target) view.showSource(target.element, target.source, true);
  }
  view.sourceSelect.onchange = updateSource;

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
    if (!select || (!resolveSourceChain && source.framework !== "react")) return;

    // The definition is immediately usable even while a host resolver is pending.
    try {
      const callers = resolveSourceChain
        ? await resolveSourceChain(element, { ...source })
        : resolveReactSourceChain(element, entries);
      if (signal.aborted || token !== revision || !locked) return;
      if (!element.isConnected || element.getAttribute(attribute) !== id) return;
      choices = sourceChoices(source, callers);
    } catch {
      return;
    }
    if (choices.length > 1) {
      view.showSources(choices, defaultSource === "nearest-caller" ? 1 : 0);
      updateSource();
    }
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
  return { dismiss, selection };
}
