import { setupResize } from "./resize";
import { setupEditor } from "./editor";
import { styles } from "./styles";
import { setupToolbar } from "./toolbar";
import type { SourceLocation, SourceManifestEntry } from "../types";

export interface Target {
  element: Element;
  source: SourceManifestEntry;
}

export function createView(styleEditor = false) {
  const host = document.createElement("rehash-compozer");
  host.lang = "en";
  host.dir = "ltr";
  host.dataset.rehashCompozerHost = "true";
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.dataset.rehashCompozerStyles = "true";
  style.textContent = styles;
  const container = document.createElement("div");
  container.dataset.rehashCompozerMount = "true";
  // Only static markup belongs here. Source metadata is plain text.
  container.innerHTML = `
    <div id="selection-layer" aria-hidden="true"></div>
    <div id="highlight" hidden></div>
    <div id="tip" role="tooltip" hidden></div>
    <div id="toolbar" role="group" aria-label="Compozer">
      <button id="move" aria-label="Move toolbar" title="Drag or use arrow keys to move">
        <svg viewBox="0 0 20 20" aria-hidden="true" fill="currentColor">
          <circle cx="7" cy="4" r="1.6"/><circle cx="13" cy="4" r="1.6"/>
          <circle cx="7" cy="10" r="1.6"/><circle cx="13" cy="10" r="1.6"/>
          <circle cx="7" cy="16" r="1.6"/><circle cx="13" cy="16" r="1.6"/>
        </svg>
      </button>
      <button id="toggle">Inspect</button>
      <button id="review" aria-expanded="false" aria-controls="notes" title="Choose notes to copy">Notes <span id="count"></span></button>
      <button class="primary" id="copy">Copy for AI</button>
      <button id="submit" hidden title="Send all pending notes to the development server">Submit</button>
      <button id="clear" title="Clear notes from the browser, feedback file and editor queue">Clear</button>
      <button id="settings" aria-label="Settings" title="Settings" aria-expanded="false" aria-controls="preferences">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">
          <path d="M10 2h4l.7 2.5 2.5 1.4 2.5-.6 2 3.4-1.8 1.9v2.8l1.8 1.9-2 3.4-2.5-.6-2.5 1.4L14 22h-4l-.7-2.5-2.5-1.4-2.5.6-2-3.4 1.8-1.9v-2.8L2.3 8.7l2-3.4 2.5.6 2.5-1.4z"/>
          <circle cx="12" cy="12" r="3.5"/>
        </svg>
      </button>
    </div>
    <section id="preferences" aria-label="Theme" hidden>
      <strong>Theme</strong>
      <button value="dark" aria-pressed="true">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z"/></svg>
        Dark
      </button>
      <button value="light" aria-pressed="false">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg>
        Light
      </button>
    </section>
    <section id="notes" aria-label="Saved notes" hidden>
      <div class="notes-heading"><strong>Choose notes to copy</strong><button id="close">Close</button></div>
      <div id="list"></div>
      <label for="preview">Prompt preview</label>
      <textarea readonly id="preview"></textarea>
      <small>Review the selected notes before copying them into your chat.</small>
    </section>
    <form id="panel" aria-labelledby="heading" hidden>
      <div id="panel-body">
        <div id="heading"></div>
        <label id="source-picker" hidden>
          Note source
          <select id="source" aria-label="Note source"></select>
        </label>
        <div id="location"></div>
        <div id="group" hidden>
          <small>Shift-click to toggle · Shift-drag to add an area</small>
          <div id="members"></div>
        </div>
        <textarea aria-label="Feedback" placeholder="What should change?"></textarea>
      </div>
      <div id="actions">
        <button type="button" id="open">Open in editor</button>
        <button type="button" id="cancel">Cancel</button>
        <button type="submit" id="save" class="primary" disabled>Save note</button>
      </div>
      <button type="button" id="resize-panel" aria-label="Resize panel"
        title="Drag or use arrow keys to resize. Double-click or press Enter to reset.">
        <svg viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <path d="M3 15 15 3M9 15 15 9"/>
        </svg>
      </button>
    </form>
    <div id="toast" role="status" hidden></div>`;
  shadow.append(style, container);
  document.body.prepend(host);

  const button = (id: string) => shadow.getElementById(id) as HTMLButtonElement;
  const panel = shadow.querySelector("form")!;
  setupResize(panel);
  const draft = panel.querySelector("textarea")!;
  const picker = shadow.getElementById("source-picker")!;
  const sourceSelect = panel.querySelector("select")!;
  const highlight = shadow.getElementById("highlight")!;
  const tip = shadow.getElementById("tip")!;
  const toast = shadow.getElementById("toast")!;
  let timer: number | undefined;

  const group = shadow.getElementById("group")!;
  const members = shadow.getElementById("members")!;
  const layer = shadow.getElementById("selection-layer")!;
  function drawSelection(elements: Element[], area?: DOMRect) {
    const fragment = document.createDocumentFragment();
    function outline(rect: DOMRect, label: string, className: string) {
      const box = document.createElement("div");
      box.className = className;
      Object.assign(box.style, {
        left: rect.left + "px", top: rect.top + "px",
        width: rect.width + "px", height: rect.height + "px",
      });
      const badge = document.createElement("span");
      badge.textContent = label;
      box.append(badge);
      fragment.append(box);
    }
    elements.forEach((el, i) => outline(el.getBoundingClientRect(), String(i + 1), "selected-item"));
    if (area) outline(area, String(elements.length) + " selected", "selection-area");
    layer.replaceChildren(fragment);
  }

  function showGroup(elements: Element[]) {
    const grouped = elements.length > 0;
    group.hidden = !grouped;
    button("open").hidden = grouped;
    shadow.getElementById("location")!.hidden = grouped;
    const tabs = shadow.getElementById("tabs");
    if (tabs) tabs.hidden = grouped;
    members.replaceChildren();
    drawSelection(elements);
    if (!grouped) return;
    highlight.hidden = tip.hidden = picker.hidden = true;
    shadow.getElementById("heading")!.textContent = elements.length + (elements.length === 1 ? " element selected" : " elements selected");
    const rect = elements[0].getBoundingClientRect();
    panel.style.left = (rect.left + rect.width / 2 > innerWidth / 2 ? 12 : innerWidth - panel.offsetWidth - 12) + "px";
    panel.style.top = "12px";
  }

  function position(element: Element) {
    const { left, top, bottom, width, height } = element.getBoundingClientRect();
    Object.assign(highlight.style, {
      left: `${left}px`,
      top: `${top}px`,
      width: `${width}px`,
      height: `${height}px`,
    });
    tip.style.left = `${Math.max(4, Math.min(left, innerWidth - tip.offsetWidth - 4))}px`;
    const tipTop = Math.max(4, top - tip.offsetHeight - 4);
    tip.style.top = `${tipTop}px`;
    if (panel.hidden) return;
    if (editor?.visible()) {
      const x = left + width / 2 > innerWidth / 2 ? 12 : innerWidth - panel.offsetWidth - 12;
      panel.style.left = x + "px";
      panel.style.top = "12px";
      return;
    }
    const y =
      bottom + panel.offsetHeight + 24 <= innerHeight ? bottom + 12 : tipTop - panel.offsetHeight - 8;
    panel.style.top = `${Math.max(12, Math.min(y, innerHeight - panel.offsetHeight - 12))}px`;
    panel.style.left = `${Math.max(12, Math.min(left, innerWidth - panel.offsetWidth - 12))}px`;
  }

  function showSource(element: Element, source: SourceLocation, locked: boolean) {
    const location = `${source.file}:${source.line}`;
    const hint = locked ? "selected" : "click to select · Shift for multiple";
    tip.textContent = `${element.localName} · ${source.component} · ${location} · ${hint}`;
    if (locked) {
      shadow.getElementById("heading")!.textContent = `Feedback · ${source.component}`;
      shadow.getElementById("location")!.textContent = `${location}:${source.column}`;
    }
    position(element);
  }

  function showSources(sources: SourceLocation[], selected: number) {
    const options = sources.map(({ component, file, line, column }, index) => {
      const label = index === 0 ? "Definition" : "Call site";
      return new Option(`${label} · ${component} · ${file}:${line}:${column}`, String(index));
    });
    sourceSelect.replaceChildren(...options);
    sourceSelect.selectedIndex = selected;
    picker.hidden = false;
  }

  function display(target: Target | null, locked = false) {
    showGroup([]);
    editor?.select(locked ? target?.element : undefined);
    highlight.hidden = tip.hidden = !target;
    panel.hidden = !locked;
    review.hidden = button("copy").hidden = locked;
    if (!picker.hidden) {
      picker.hidden = true;
      sourceSelect.replaceChildren();
    }
    if (!target) return;
    const { element, source } = target;
    showSource(element, source, locked);
    if (locked) {
      closeNotes();
      draft.focus({ preventScroll: true });
    }
  }

  const editor = styleEditor ? setupEditor(panel, draft, position) : undefined;
  const review = button("review");
  const notes = shadow.getElementById("notes")!;
  const toolbar = setupToolbar(shadow, closeNotes);
  function closeNotes() {
    notes.hidden = true;
    review.setAttribute("aria-expanded", "false");
  }
  button("close").onclick = () => {
    closeNotes();
    review.focus();
  };

  function notify(message: string) {
    toast.textContent = message;
    toast.hidden = false;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      toast.hidden = true;
    }, 3000);
  }

  return {
    host,
    members,
    drawSelection,
    showGroup,
    editor,
    panel,
    draft,
    display,
    sourceSelect,
    showSource,
    showSources,
    position,
    notify,
    toggle: button("toggle"),
    submit: button("submit"),
    clear: button("clear"),
    open: button("open"),
    cancel: button("cancel"),
    save: button("save"),
    count: shadow.getElementById("count")!,
    notes,
    showNotes: toolbar.showNotes,
    review,
    closeNotes,
    copy: button("copy"),
    list: shadow.getElementById("list")!,
    preview: shadow.querySelector<HTMLTextAreaElement>("#preview")!,
    destroy() {
      editor?.select();
      toolbar.destroy();
      window.clearTimeout(timer);
      host.remove();
    },
  };
}

export type View = ReturnType<typeof createView>;
