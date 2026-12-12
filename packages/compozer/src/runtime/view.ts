import { styles } from "./styles";
import type { SourceManifestEntry } from "../types";

export interface Target {
  element: Element;
  source: SourceManifestEntry;
}

export function createView() {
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
    <div id="highlight" hidden></div>
    <div id="tip" role="tooltip" hidden></div>
    <div id="toolbar" role="group" aria-label="Compozer">
      <button id="toggle">Inspect</button>
      <button id="review" aria-expanded="false" aria-controls="notes" title="Choose notes to copy">Notes <span id="count"></span></button>
      <button class="primary" id="copy">Copy for AI</button>
      <button id="submit" title="Send all pending notes to the development server">Submit</button>
      <button id="clear" title="Clear notes from the browser, feedback file and editor queue">Clear</button>
    </div>
    <section id="notes" aria-label="Saved notes" hidden>
      <div class="notes-heading"><strong>Choose notes to copy</strong><button id="close">Close</button></div>
      <div id="list"></div>
      <label for="preview">Prompt preview</label>
      <textarea readonly id="preview"></textarea>
      <small>Review the text before sharing. Submit sends all pending notes.</small>
    </section>
    <form id="panel" aria-labelledby="heading" hidden>
      <div id="heading"></div>
      <div id="location"></div>
      <textarea aria-label="Feedback" placeholder="What should change?"></textarea>
      <div id="actions">
        <button type="button" id="open">Open in editor</button>
        <button type="button" id="cancel">Cancel</button>
        <button type="submit" id="save" class="primary" disabled>Save note</button>
      </div>
    </form>
    <div id="toast" role="status" hidden></div>`;
  shadow.append(style, container);
  document.body.prepend(host);

  const button = (id: string) => shadow.getElementById(id) as HTMLButtonElement;
  const panel = shadow.querySelector("form")!;
  const draft = panel.querySelector("textarea")!;
  const highlight = shadow.getElementById("highlight")!;
  const tip = shadow.getElementById("tip")!;
  const toast = shadow.getElementById("toast")!;
  let timer: number | undefined;

  function position(element: Element) {
    const { left, top, bottom, width, height } = element.getBoundingClientRect();
    Object.assign(highlight.style, {
      left: `${left}px`,
      top: `${top}px`,
      width: `${width}px`,
      height: `${height}px`,
    });
    tip.style.left = `${Math.max(4, Math.min(left, innerWidth - tip.offsetWidth - 4))}px`;
    tip.style.top = `${Math.max(4, top - 30)}px`;
    if (panel.hidden) return;
    const y =
      bottom + panel.offsetHeight + 24 <= innerHeight ? bottom + 12 : top - panel.offsetHeight - 12;
    panel.style.top = `${Math.max(12, Math.min(y, innerHeight - panel.offsetHeight - 12))}px`;
    panel.style.left = `${Math.max(12, Math.min(left, innerWidth - panel.offsetWidth - 12))}px`;
  }

  function display(target: Target | null, locked = false) {
    highlight.hidden = tip.hidden = !target;
    panel.hidden = !locked;
    review.hidden = button("copy").hidden = locked;
    if (!target) return;
    const { element, source } = target;
    const location = `${source.file}:${source.line}`;
    const hint = locked ? "selected" : "click to select";
    tip.textContent = `${element.localName} · ${source.component} · ${location} · ${hint}`;
    if (locked) {
      closeNotes();
      shadow.getElementById("heading")!.textContent = `Feedback · ${source.component}`;
      shadow.getElementById("location")!.textContent = `${location}:${source.column}`;
      draft.focus({ preventScroll: true });
    }
    position(element);
  }

  const review = button("review");
  const notes = shadow.getElementById("notes")!;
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
    panel,
    draft,
    display,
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
    review,
    closeNotes,
    copy: button("copy"),
    list: shadow.getElementById("list")!,
    preview: shadow.querySelector<HTMLTextAreaElement>("#preview")!,
    destroy() {
      window.clearTimeout(timer);
      host.remove();
    },
  };
}

export type View = ReturnType<typeof createView>;
