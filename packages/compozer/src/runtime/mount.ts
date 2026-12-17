import type { CompozerFeedback, CompozerOverlayOptions } from "../types";
import { elementSnapshot } from "./dom";
import { createInspector } from "./inspector";
import { createView } from "./view";
import { createNotePicker } from "./copy";

function readNotes(key: string): CompozerFeedback[] {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(stored)) return [];
    return stored.filter(
      (note) =>
        typeof note?.id === "string" &&
        typeof note.message === "string" &&
        note.source &&
        note.page &&
        note.element,
    );
  } catch {
    return [];
  }
}

function post(value: unknown): RequestInit {
  return {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(value),
  };
}

export function mountCompozer(options: CompozerOverlayOptions = {}): () => void {
  if (document.querySelector("rehash-compozer[data-rehash-compozer-host]")) return () => {};
  const {
    project,
    storageKey = "rehash-compozer:feedback:v1",
    endpoint = "/__compozer/feedback",
    openEndpoint = "/__compozer/open",
  } = options;
  const controller = new AbortController();
  const { signal } = controller;
  const view = createView(options.styleEditor);
  const renderNotes = createNotePicker(view, project);
  const inspector = createInspector(view, options, signal);
  let notes = readNotes(storageKey);
  renderNotes(notes);
  let operation: "submit" | "clear" | null = null;
  const pending = () => notes.filter((note) => note.status !== "submitted");

  function refresh() {
    const count = pending().length;
    view.submit.disabled = !!operation || !count;
    view.submit.textContent = operation === "submit" ? "Submitting…" : "Submit";
    view.clear.hidden = !notes.length;
    view.clear.disabled = !!operation;
    view.clear.textContent = operation === "clear" ? "Clearing…" : "Clear";
    view.save.disabled = operation === "clear" || (!view.draft.value.trim() && !view.editor?.changed());
  }

  function persist(message: string) {
    renderNotes(notes);
    try {
      localStorage.setItem(storageKey, JSON.stringify(notes));
      view.notify(message);
    } catch {
      view.notify("Browser storage unavailable. Changes will not survive a reload.");
    }
    refresh();
  }

  function save() {
    const target = inspector.selection();
    const styleChanges = view.editor?.changes();
    const message = view.draft.value.trim() || (styleChanges ? "Apply the approved spacing changes." : "");
    if (!target) return inspector.dismiss();
    if (!message || operation === "clear") return;
    const group = inspector.group();
    if (!group.length && !target.element.isConnected) return inspector.dismiss();
    if (group.some((item) => !item.element.isConnected)) {
      view.notify("A selected element was removed. Remove it from the selection to continue.");
      return;
    }
    const additionalTargets = group.slice(1).map((item) => ({
      source: { ...item.source }, sourceKind: item.sourceKind, element: elementSnapshot(item.element),
    }));
    notes.push({
      id:
        globalThis.crypto?.randomUUID?.() ??
        `cz_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      message,
      ...(additionalTargets.length && { additionalTargets }),
      ...(styleChanges && { styleChanges }),
      source: { ...target.source },
      sourceKind: target.sourceKind,
      element: elementSnapshot(target.element),
      page: { url: location.href, title: document.title },
      createdAt: new Date().toISOString(),
      status: "pending",
    });
    inspector.dismiss();
    persist("Note saved in this browser.");
  }

  async function send(action: "submit" | "clear") {
    if (operation) return;
    const batch = pending();
    if (action === "submit" && !batch.length) return;
    operation = action;
    refresh();
    try {
      const request =
        action === "submit" ? post({ project, feedbacks: batch }) : { method: "DELETE" };
      const response = await fetch(endpoint, { ...request, signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const result = await response.json();
      if (signal.aborted) return;
      if (action === "clear") {
        notes = [];
        inspector.dismiss();
        persist(
          result.adapter?.ok === false
            ? "Notes cleared. The editor queue could not be cleared."
            : "Notes cleared.",
        );
      } else {
        for (const item of batch) item.status = "submitted";
        persist(
          result.adapter?.generated
            ? "Notes submitted. Copilot Chat started."
            : result.adapter?.ok === false
            ? "Notes saved locally. Editor delivery failed."
            : "Notes submitted.",
        );
      }
    } catch (error) {
      if (signal.aborted) return;
      if (action === "submit") for (const item of batch) item.status = "error";
      persist(
        `Could not ${action} notes. ${error instanceof Error ? error.message : "Try again."}`,
      );
    } finally {
      operation = null;
      refresh();
    }
  }

  view.open.onclick = async () => {
    const target = inspector.selection();
    if (!target) return;
    try {
      const response = await fetch(openEndpoint, { ...post(target.source), signal });
      if (!response.ok) throw new Error();
      const { url } = await response.json();
      if (!signal.aborted && url) location.href = url;
    } catch {
      if (!signal.aborted) view.notify("Could not open the source in your editor.");
    }
  };
  view.draft.oninput = refresh;
  if (view.editor) view.panel.addEventListener("input", refresh, { signal });
  view.draft.onkeydown = (event) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      save();
    }
  };
  view.panel.onsubmit = (event) => {
    event.preventDefault();
    save();
  };
  view.submit.onclick = () => void send("submit");
  view.clear.onclick = () => void send("clear");
  refresh();
  return () => {
    controller.abort();
    view.destroy();
  };
}
