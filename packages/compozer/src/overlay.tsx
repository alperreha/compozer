import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import type {
  CompozerFeedback,
  CompozerOverlayOptions,
  ElementSnapshot,
  SourceLocation,
} from "./types";

const DEFAULT_STORAGE_KEY = "compozer:feedback:v1";
const DEFAULT_ENDPOINT = "/__compozer/feedback";
const DEFAULT_OPEN_ENDPOINT = "/__compozer/open";
const SOURCE_SELECTOR = "[data-compozer-file]";

const styles = `
  .cz-root, .cz-root * { box-sizing: border-box; }
  .cz-root { position: fixed; inset: 0; z-index: 2147483646; pointer-events: none; font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #e8eaf2; }
  .cz-highlight { position: fixed; border: 2px solid #a78bfa; background: rgba(124, 58, 237, .10); border-radius: 6px; box-shadow: 0 0 0 1px rgba(255,255,255,.55) inset, 0 10px 40px rgba(15, 8, 35, .2); transition: top 50ms linear, left 50ms linear, width 50ms linear, height 50ms linear; pointer-events: none; }
  .cz-label { position: fixed; max-width: 420px; padding: 5px 8px; border-radius: 6px; background: #6d28d9; color: white; font: 600 11px/1.25 ui-monospace, SFMono-Regular, Menlo, monospace; box-shadow: 0 5px 18px rgba(46, 16, 101, .28); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cz-label::after { content: " · tıklayarak seç"; color: #ddd6fe; font-family: Inter, ui-sans-serif, system-ui, sans-serif; font-weight: 500; }
  .cz-label-selected::after { content: " · seçildi"; }
  .cz-panel { position: fixed; width: min(380px, calc(100vw - 24px)); padding: 16px; border: 1px solid rgba(255,255,255,.12); border-radius: 16px; background: rgba(20, 20, 28, .97); box-shadow: 0 24px 80px rgba(0,0,0,.38); pointer-events: auto; backdrop-filter: blur(18px); }
  .cz-panel h3 { margin: 0 0 5px; color: white; font-size: 14px; line-height: 1.35; }
  .cz-source { color: #b9a4ff; font: 500 11px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace; overflow-wrap: anywhere; }
  .cz-panel textarea { width: 100%; min-height: 98px; margin-top: 12px; resize: vertical; border: 1px solid #3f3f4b; border-radius: 10px; outline: 0; padding: 10px 11px; background: #111116; color: white; font: 13px/1.45 inherit; }
  .cz-panel textarea:focus { border-color: #8b5cf6; box-shadow: 0 0 0 3px rgba(139,92,246,.18); }
  .cz-actions { display: flex; align-items: center; justify-content: flex-end; gap: 8px; margin-top: 10px; }
  .cz-button { appearance: none; border: 0; border-radius: 9px; padding: 8px 11px; background: #30303a; color: #f5f3ff; cursor: pointer; font: 650 12px/1 inherit; }
  .cz-button:hover { background: #3c3c48; }
  .cz-button:disabled { opacity: .45; cursor: not-allowed; }
  .cz-primary { background: #7c3aed; }
  .cz-primary:hover { background: #8b5cf6; }
  .cz-danger { color: #fca5a5; }
  .cz-dock { position: fixed; right: 18px; bottom: 18px; display: flex; align-items: center; gap: 8px; pointer-events: auto; }
  .cz-pill { display: flex; align-items: center; gap: 8px; min-height: 42px; padding: 6px; border: 1px solid rgba(255,255,255,.13); border-radius: 999px; background: rgba(20,20,28,.96); box-shadow: 0 15px 45px rgba(0,0,0,.3); }
  .cz-toggle { display: inline-flex; align-items: center; gap: 7px; border-radius: 999px; padding: 9px 12px; }
  .cz-dot { width: 8px; height: 8px; border-radius: 50%; background: #71717a; }
  .cz-on .cz-dot { background: #a78bfa; box-shadow: 0 0 0 4px rgba(167,139,250,.15); }
  .cz-count { min-width: 28px; height: 28px; display: grid; place-items: center; padding: 0 7px; border-radius: 99px; background: #2d2d37; color: #ddd6fe; font: 700 11px/1 inherit; }
  .cz-toast { position: fixed; left: 50%; bottom: 72px; transform: translateX(-50%); max-width: calc(100vw - 28px); border: 1px solid rgba(255,255,255,.12); border-radius: 10px; padding: 10px 13px; background: #18181f; color: #f5f3ff; box-shadow: 0 12px 40px rgba(0,0,0,.3); font-size: 12px; pointer-events: none; }
`;

function readFeedback(storageKey: string): CompozerFeedback[] {
  try {
    const value = window.localStorage.getItem(storageKey);
    if (!value) return [];
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function uniqueId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `cz_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

function sourceFromElement(element: HTMLElement): SourceLocation | null {
  const file = element.dataset.compozerFile;
  const line = Number(element.dataset.compozerLine);
  const column = Number(element.dataset.compozerColumn);
  if (!file || !Number.isFinite(line) || !Number.isFinite(column)) return null;
  return {
    file,
    line,
    column,
    component: element.dataset.compozerComponent || "Anonymous",
  };
}

function cssSelector(element: HTMLElement): string {
  if (element.id) return `#${CSS.escape(element.id)}`;
  const parts: string[] = [];
  let current: HTMLElement | null = element;
  while (current && current !== document.body && parts.length < 4) {
    let part = current.tagName.toLowerCase();
    const stableClass = [...current.classList].find((name) => !name.startsWith("cz-"));
    if (stableClass) part += `.${CSS.escape(stableClass)}`;
    if (current.parentElement) {
      const siblings = [...current.parentElement.children].filter(
        (child) => child.tagName === current?.tagName,
      );
      if (siblings.length > 1) part += `:nth-of-type(${siblings.indexOf(current) + 1})`;
    }
    parts.unshift(part);
    current = current.parentElement;
  }
  return parts.join(" > ");
}

function elementSnapshot(element: HTMLElement): ElementSnapshot {
  return {
    tag: element.tagName.toLowerCase(),
    text: (element.innerText || element.textContent || "").trim().replace(/\s+/g, " ").slice(0, 240),
    selector: cssSelector(element),
  };
}

function shortcutMatches(event: KeyboardEvent, shortcut: string): boolean {
  const parts = shortcut.toLowerCase().split("+").map((part) => part.trim());
  const key = parts.at(-1);
  const usesMod = parts.includes("mod");
  const modifierMatches = usesMod
    ? event.ctrlKey !== event.metaKey
    : event.ctrlKey === parts.includes("ctrl") && event.metaKey === parts.includes("meta");
  return (
    event.key.toLowerCase() === key &&
    modifierMatches &&
    event.shiftKey === parts.includes("shift") &&
    event.altKey === parts.includes("alt")
  );
}

function isMacOS(): boolean {
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
}

function shortcutLabel(shortcut: string): string {
  return shortcut
    .split("+")
    .map((part) => {
      const value = part.trim().toLowerCase();
      if (value === "mod") return "⌘ / Ctrl";
      if (value === "meta") return "⌘";
      if (value === "shift") return "Shift";
      if (value === "alt") return isMacOS() ? "⌥" : "Alt";
      return value.toUpperCase();
    })
    .join(" + ");
}

interface Selection {
  element: HTMLElement;
  source: SourceLocation;
  rect: DOMRect;
}

export function CompozerOverlay({
  endpoint = DEFAULT_ENDPOINT,
  openEndpoint = DEFAULT_OPEN_ENDPOINT,
  project,
  storageKey = DEFAULT_STORAGE_KEY,
  shortcut = "mod+shift+c",
  initiallyActive = false,
}: CompozerOverlayOptions) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState(initiallyActive);
  const [hovered, setHovered] = useState<Selection | null>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [draft, setDraft] = useState("");
  const [feedback, setFeedback] = useState<CompozerFeedback[]>(() => readFeedback(storageKey));
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const pending = useMemo(() => feedback.filter((item) => item.status !== "submitted"), [feedback]);

  useEffect(() => {
    window.localStorage.setItem(storageKey, JSON.stringify(feedback));
  }, [feedback, storageKey]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const updateTargetRects = useCallback(() => {
    setHovered((current) =>
      current ? { ...current, rect: current.element.getBoundingClientRect() } : null,
    );
    setSelection((current) =>
      current ? { ...current, rect: current.element.getBoundingClientRect() } : null,
    );
  }, []);

  useEffect(() => {
    window.addEventListener("scroll", updateTargetRects, true);
    window.addEventListener("resize", updateTargetRects);
    return () => {
      window.removeEventListener("scroll", updateTargetRects, true);
      window.removeEventListener("resize", updateTargetRects);
    };
  }, [updateTargetRects]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (shortcutMatches(event, shortcut)) {
        event.preventDefault();
        setActive((value) => !value);
        setHovered(null);
        setSelection(null);
      }
      if (event.key === "Escape") {
        if (selection) {
          setSelection(null);
          setHovered(null);
        } else {
          setHovered(null);
          setActive(false);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [selection, shortcut]);

  useEffect(() => {
    if (!active) return;

    const selectable = (target: EventTarget | null): HTMLElement | null => {
      if (!(target instanceof HTMLElement)) return null;
      if (hostRef.current?.contains(target)) return null;
      return target.closest<HTMLElement>(SOURCE_SELECTOR);
    };

    const onMove = (event: PointerEvent) => {
      // A click locks the target. Hover inspection resumes after dismissing the form.
      if (selection) return;
      const element = selectable(event.target);
      if (!element) return setHovered(null);
      const source = sourceFromElement(element);
      if (source) setHovered({ element, source, rect: element.getBoundingClientRect() });
    };

    const onClick = (event: MouseEvent) => {
      if (selection) return;
      const element = selectable(event.target);
      if (!element) return;
      const source = sourceFromElement(element);
      if (!source) return;
      event.preventDefault();
      event.stopPropagation();
      const target = { element, source, rect: element.getBoundingClientRect() };
      setHovered(target);
      setSelection(target);
    };

    document.addEventListener("pointermove", onMove, true);
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("pointermove", onMove, true);
      document.removeEventListener("click", onClick, true);
    };
  }, [active, selection]);

  const saveDraft = () => {
    if (!selection || !draft.trim()) return;
    const item: CompozerFeedback = {
      id: uniqueId(),
      message: draft.trim(),
      source: selection.source,
      element: elementSnapshot(selection.element),
      page: { url: window.location.href, title: document.title },
      createdAt: new Date().toISOString(),
      status: "pending",
    };
    setFeedback((items) => [...items, item]);
    setDraft("");
    setSelection(null);
    setHovered(null);
    setToast("Feedback tarayıcıya kaydedildi");
  };

  const submitAll = async () => {
    if (!pending.length || submitting) return;
    setSubmitting(true);
    const ids = new Set(pending.map((item) => item.id));
    setFeedback((items) =>
      items.map((item) => (ids.has(item.id) ? { ...item, status: "submitting" } : item)),
    );

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ project, feedbacks: pending }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setFeedback((items) =>
        items.map((item) => (ids.has(item.id) ? { ...item, status: "submitted" } : item)),
      );
      setToast(`${pending.length} feedback development server'a gönderildi`);
    } catch (error) {
      setFeedback((items) =>
        items.map((item) => (ids.has(item.id) ? { ...item, status: "error" } : item)),
      );
      setToast(`Gönderilemedi: ${error instanceof Error ? error.message : "bilinmeyen hata"}`);
    } finally {
      setSubmitting(false);
    }
  };

  const openInEditor = async () => {
    if (!selection) return;
    try {
      const response = await fetch(openEndpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(selection.source),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const result = (await response.json()) as { url?: string };
      if (result.url) window.location.href = result.url;
    } catch (error) {
      setToast(`Editör açılamadı: ${error instanceof Error ? error.message : "bilinmeyen hata"}`);
    }
  };

  const panelPosition = selection
    ? {
        left: Math.max(12, Math.min(selection.rect.left, window.innerWidth - 392)),
        top:
          selection.rect.bottom + 12 + 260 < window.innerHeight
            ? selection.rect.bottom + 12
            : Math.max(12, selection.rect.top - 272),
      }
    : undefined;
  const inspectTarget = selection ?? hovered;

  return (
    <div className="cz-root" ref={hostRef} data-compozer-ui="true">
      <style>{styles}</style>
      {active && inspectTarget && (
        <>
          <div
            className="cz-highlight"
            style={{
              left: inspectTarget.rect.left,
              top: inspectTarget.rect.top,
              width: inspectTarget.rect.width,
              height: inspectTarget.rect.height,
            }}
          />
          <div
            className={`cz-label ${selection ? "cz-label-selected" : ""}`}
            style={{
              left: Math.max(4, Math.min(inspectTarget.rect.left, window.innerWidth - 432)),
              top: Math.max(4, inspectTarget.rect.top - 27),
            }}
          >
            {inspectTarget.element.tagName.toLowerCase()} · {inspectTarget.source.component} · {inspectTarget.source.file}:{inspectTarget.source.line}
          </div>
        </>
      )}
      {active && selection && (
        <>
          <section className="cz-panel" style={panelPosition}>
            <h3>Feedback bırak · {selection.source.component}</h3>
            <div className="cz-source">
              {selection.source.file}:{selection.source.line}:{selection.source.column}
            </div>
            <textarea
              autoFocus
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if ((event.metaKey || event.ctrlKey) && event.key === "Enter") saveDraft();
              }}
              placeholder="Örn. Like butonu tıklandığında sayaç güncellenmiyor…"
            />
            <div className="cz-actions">
              <button className="cz-button" type="button" onClick={openInEditor}>Kodda aç</button>
              <button className="cz-button" type="button" onClick={() => {
                setSelection(null);
                setHovered(null);
              }}>Vazgeç</button>
              <button className="cz-button cz-primary" type="button" disabled={!draft.trim()} onClick={saveDraft}>
                Feedback bırak
              </button>
            </div>
          </section>
        </>
      )}

      <div className="cz-dock">
        <div className="cz-pill">
          <button
            className={`cz-button cz-toggle ${active ? "cz-on" : ""}`}
            type="button"
            title={`${shortcutLabel(shortcut)} ile aç/kapat`}
            onClick={() => {
              setActive((value) => !value);
              setHovered(null);
              setSelection(null);
            }}
          >
            <span className="cz-dot" /> Feedback {active ? "açık" : "kapalı"}
          </button>
          <span className="cz-count" title="Gönderilmeyi bekleyen feedback">{pending.length}</span>
          <button
            className="cz-button cz-primary"
            type="button"
            disabled={!pending.length || submitting}
            onClick={submitAll}
          >
            {submitting ? "Gönderiliyor…" : "Submit"}
          </button>
          {feedback.length > 0 && (
            <button
              className="cz-button cz-danger"
              type="button"
              title="Yerel feedback listesini temizle"
              onClick={() => setFeedback([])}
            >
              Temizle
            </button>
          )}
        </div>
      </div>
      {toast && <div className="cz-toast">{toast}</div>}
    </div>
  );
}

const mountedRoots = new WeakMap<Element, Root>();

export function mountCompozer(options: CompozerOverlayOptions = {}): () => void {
  const container = document.createElement("div");
  container.dataset.compozerUiHost = "true";
  document.body.appendChild(container);
  const root = createRoot(container);
  mountedRoots.set(container, root);
  root.render(<CompozerOverlay {...options} />);

  return () => {
    mountedRoots.get(container)?.unmount();
    mountedRoots.delete(container);
    container.remove();
  };
}
