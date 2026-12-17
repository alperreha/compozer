import { setupArea } from "./area";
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

  const group = new Map<Element, Selection>();
  const cancelArea = setupArea(view, signal, () => active, () => [...group.keys()], changeGroup);

  function dismiss() {
    cancelArea();
    group.clear();
    revision++;
    locked = false;
    current = candidate = null;
    choices = [];
    view.display(null);
    view.draft.value = "";
    view.save.disabled = true;
  }

  function selection(): Selection | null {
    if (group.size) return group.values().next().value ?? null;
    if (!locked || !current) return null;
    const index = view.sourceSelect.selectedIndex;
    if (index < 0) return current;
    return {
      element: current.element,
      source: choices[index],
      sourceKind: index === 0 ? "definition" : "call-site",
    };
  }

  function renderGroup() {
    if (!group.size) return dismiss();
    locked = true;
    current = candidate = null;
    choices = [];
    view.display(null, true);
    view.closeNotes();
    view.showGroup([...group.keys()]);
    let index = 0;
    for (const [element, item] of group) {
      const number = ++index;
      const row = document.createElement("div");
      const label = document.createElement("span");
      label.textContent = number + ". <" + element.localName + "> " +
        (element.textContent?.trim().slice(0, 80) || element.id);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "×";
      remove.setAttribute("aria-label", "Remove element " + number);
      remove.onclick = () => {
        group.delete(element);
        renderGroup();
      };
      const picker = document.createElement("select");
      picker.setAttribute("aria-label", "Source for element " + number);
      row.append(label, remove, picker);
      view.members.append(row);
      const native = entries[element.getAttribute(attribute)!];
      const show = (locations: SourceLocation[]) => {
        const options = locations.map((source, i) =>
          new Option(source.component + " · " + source.file + ":" + source.line + ":" + source.column, String(i)));
        picker.replaceChildren(...options);
        picker.disabled = locations.length === 1;
        picker.onchange = () => {
          item.source = locations[picker.selectedIndex];
          item.sourceKind = picker.selectedIndex ? "call-site" : "definition";
        };
        const chosen = locations.findIndex((s) => s.file === item.source.file &&
          s.line === item.source.line && s.column === item.source.column);
        picker.selectedIndex = item.sourceKind && chosen >= 0 ? chosen :
          defaultSource === "nearest-caller" && locations.length > 1 ? 1 : 0;
        if (locations.length > 1) picker.dispatchEvent(new Event("change"));
      };
      show([item.source]);
      if (native) void Promise.resolve(resolveChoices(element, native)).then((locations) => {
        if (row.isConnected && locations.length > 1) show(locations);
      });
    }
    view.panel.dispatchEvent(new Event("input"));
    view.draft.focus({ preventScroll: true });
  }

  async function changeGroup(elements: Element[], toggle: boolean) {
    if (view.editor?.changed()) {
      view.notify("Save or reset your style preview before selecting a group.");
      return;
    }
    const token = ++revision;
    if (elements.some((el) => !entries[el.getAttribute(attribute)!])) await load();
    if (signal.aborted || token !== revision) return;
    if (!elements.length) {
      view.notify("No selectable elements in this area.");
      return;
    }
    const first = selection();
    if (first && !group.size) group.set(first.element, first);
    for (const element of elements) {
      if (group.has(element)) {
        if (toggle) group.delete(element);
        continue;
      }
      const id = element.getAttribute(attribute)!;
      const source = entries[id];
      if (element.isConnected && source?.id === id) group.set(element, { element, source });
    }

    renderGroup();
  }

  function resolveChoices(element: Element, source: SourceLocation) {
    try {
      if (resolveSourceChain) {
        return Promise.resolve(resolveSourceChain(element, { ...source }))
          .then((callers) => sourceChoices(source, callers))
          .catch(() => [source]);
      }
      return sourceChoices(source, source.framework === "react" ? resolveReactSourceChain(element, entries) : []);
    } catch {
      return [source];
    }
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
    const result = resolveChoices(element, source);
    const resolved = Array.isArray(result) ? result : await result;
    if (signal.aborted || token !== revision || !locked) return;
    if (!element.isConnected || element.getAttribute(attribute) !== id) return;
    choices = resolved;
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
    if (group.size) {
      view.panel.style.left = Math.max(12, Math.min(parseFloat(view.panel.style.left), innerWidth - view.panel.offsetWidth - 12)) + "px";
      view.drawSelection([...group.keys()]);
      return;
    }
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
      if (!group.size && (!locked || !current)) dismiss();
      if (active) void load();
    },
    options,
  );
  setActive(initiallyActive ?? false);
  return { dismiss, selection, group: () => [...group.values()] };
}
