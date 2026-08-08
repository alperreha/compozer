import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Button } from "./components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "./components/ui/card";
import { Textarea } from "./components/ui/textarea";
import shadowStyles from "./generated-styles";
import type {
  CompozerFeedback,
  CompozerOverlayOptions,
  ElementSnapshot,
  SourceLocation,
  SourceManifest,
  SourceManifestEntry,
} from "./types";

const DEFAULT_STORAGE_KEY = "rehash-compozer:feedback:v1";
const DEFAULT_ENDPOINT = "/__compozer/feedback";
const DEFAULT_OPEN_ENDPOINT = "/__compozer/open";
const DEFAULT_MANIFEST_ENDPOINT = "/__compozer/manifest";
const SOURCE_SELECTOR = "[data-compozer-id]";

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

function sourceFromElement(
  element: HTMLElement,
  entries: Record<string, SourceManifestEntry>,
): SourceLocation | null {
  const id = element.dataset.compozerId;
  if (!id) return null;
  return entries[id] ?? null;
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
  manifestEndpoint = DEFAULT_MANIFEST_ENDPOINT,
  project,
  storageKey = DEFAULT_STORAGE_KEY,
  shortcut = "mod+shift+c",
  initiallyActive = false,
}: CompozerOverlayOptions) {
  const [active, setActive] = useState(initiallyActive);
  const [hovered, setHovered] = useState<Selection | null>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [draft, setDraft] = useState("");
  const [feedback, setFeedback] = useState<CompozerFeedback[]>(() => readFeedback(storageKey));
  const [submitting, setSubmitting] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const manifestRef = useRef<Record<string, SourceManifestEntry>>({});
  const manifestRequestRef = useRef<Promise<Record<string, SourceManifestEntry>> | null>(null);
  const pending = useMemo(() => feedback.filter((item) => item.status !== "submitted"), [feedback]);

  const loadManifest = useCallback(async (): Promise<Record<string, SourceManifestEntry>> => {
    if (manifestRequestRef.current) return manifestRequestRef.current;
    const request = fetch(manifestEndpoint)
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const value = (await response.json()) as SourceManifest;
        manifestRef.current = value.entries ?? {};
        return manifestRef.current;
      })
      .catch(() => manifestRef.current)
      .finally(() => {
        manifestRequestRef.current = null;
      });
    manifestRequestRef.current = request;
    return request;
  }, [manifestEndpoint]);

  useEffect(() => {
    if (active) void loadManifest();
  }, [active, loadManifest]);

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

    const selectable = (event: PointerEvent | MouseEvent): HTMLElement | null => {
      for (const target of event.composedPath()) {
        if (!(target instanceof HTMLElement)) continue;
        if (target.matches("rehash-compozer, [data-rehash-compozer-root]")) return null;
        const sourceElement = target.closest<HTMLElement>(SOURCE_SELECTOR);
        if (sourceElement) return sourceElement;
      }
      return null;
    };

    const onMove = (event: PointerEvent) => {
      // A click locks the target. Hover inspection resumes after dismissing the form.
      if (selection) return;
      const element = selectable(event);
      if (!element) return setHovered(null);
      const showHovered = (source: SourceLocation | null) => {
        if (source && element.isConnected) {
          setHovered({ element, source, rect: element.getBoundingClientRect() });
        }
      };
      const source = sourceFromElement(element, manifestRef.current);
      if (source) showHovered(source);
      else {
        void loadManifest().then((entries) => showHovered(sourceFromElement(element, entries)));
      }
    };

    const onClick = (event: MouseEvent) => {
      if (selection) return;
      const element = selectable(event);
      if (!element) return;
      event.preventDefault();
      event.stopPropagation();
      const lockSelection = (source: SourceLocation | null) => {
        if (!source || !element.isConnected) return;
        const target = { element, source, rect: element.getBoundingClientRect() };
        setHovered(target);
        setSelection(target);
      };
      const source = sourceFromElement(element, manifestRef.current);
      if (source) lockSelection(source);
      else {
        void loadManifest().then((entries) => lockSelection(sourceFromElement(element, entries)));
      }
    };

    document.addEventListener("pointermove", onMove, true);
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("pointermove", onMove, true);
      document.removeEventListener("click", onClick, true);
    };
  }, [active, loadManifest, selection]);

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
      const result = (await response.json()) as {
        adapter?: { ok?: boolean; generated?: boolean };
      };
      setFeedback((items) =>
        items.map((item) => (ids.has(item.id) ? { ...item, status: "submitted" } : item)),
      );
      setToast(
        result.adapter?.generated
          ? `${pending.length} feedback gönderildi; VS Code Copilot Chat başlatıldı`
          : `${pending.length} feedback development server'a gönderildi`,
      );
    } catch (error) {
      setFeedback((items) =>
        items.map((item) => (ids.has(item.id) ? { ...item, status: "error" } : item)),
      );
      setToast(`Gönderilemedi: ${error instanceof Error ? error.message : "bilinmeyen hata"}`);
    } finally {
      setSubmitting(false);
    }
  };

  const clearAll = async () => {
    if (clearing) return;
    setClearing(true);
    try {
      const response = await fetch(endpoint, { method: "DELETE" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const result = (await response.json()) as { adapter?: { ok?: boolean } };
      setFeedback([]);
      setDraft("");
      setSelection(null);
      setHovered(null);
      setToast(
        result.adapter?.ok
          ? "Feedback tarayıcıdan, dosyadan ve adapter kuyruğundan temizlendi"
          : "Feedback tarayıcıdan ve dosyadan temizlendi",
      );
    } catch (error) {
      setToast(`Temizlenemedi: ${error instanceof Error ? error.message : "bilinmeyen hata"}`);
    } finally {
      setClearing(false);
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
    <div
      className="pointer-events-none fixed inset-0 box-border text-sm text-foreground antialiased"
      data-rehash-compozer-root="true"
    >
      {active && inspectTarget && (
        <>
          <div
            className="pointer-events-none fixed rounded-md border-2 border-blue-600 bg-blue-600/10 shadow-[inset_0_0_0_1px_rgba(255,255,255,.55),0_10px_40px_rgba(15,23,42,.2)] transition-[top,left,width,height] duration-75"
            style={{
              left: inspectTarget.rect.left,
              top: inspectTarget.rect.top,
              width: inspectTarget.rect.width,
              height: inspectTarget.rect.height,
            }}
          />
          <div
            className="pointer-events-none fixed max-w-[420px] overflow-hidden rounded-md bg-blue-600 px-2 py-1.5 font-mono text-[11px] font-semibold leading-tight text-white shadow-lg whitespace-nowrap text-ellipsis"
            style={{
              left: Math.max(4, Math.min(inspectTarget.rect.left, window.innerWidth - 432)),
              top: Math.max(4, inspectTarget.rect.top - 30),
            }}
          >
            {inspectTarget.element.tagName.toLowerCase()} · {inspectTarget.source.component} ·{" "}
            {inspectTarget.source.file}:{inspectTarget.source.line}
            <span className="font-sans font-medium text-blue-100">
              {selection ? " · seçildi" : " · tıklayarak seç"}
            </span>
          </div>
        </>
      )}
      {active && selection && (
        <Card
          className="pointer-events-auto fixed w-[min(380px,calc(100vw-24px))] gap-4 border-white/10 bg-slate-950/95 py-4 shadow-[0_24px_80px_rgba(0,0,0,.42)] backdrop-blur-xl"
          style={panelPosition}
        >
          <CardHeader className="px-4">
            <CardTitle className="text-sm text-white">
              Feedback bırak · {selection.source.component}
            </CardTitle>
            <CardDescription className="break-all font-mono text-[11px] text-blue-300">
              {selection.source.file}:{selection.source.line}:{selection.source.column}
            </CardDescription>
          </CardHeader>
          <CardContent className="px-4">
            <Textarea
              autoFocus
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if ((event.metaKey || event.ctrlKey) && event.key === "Enter") saveDraft();
              }}
              placeholder="Örn. Like butonu tıklandığında sayaç güncellenmiyor…"
              aria-label="Feedback"
            />
          </CardContent>
          <CardFooter className="flex-wrap px-4">
            <Button size="sm" variant="secondary" onClick={openInEditor}>
              Kodda aç
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setSelection(null);
                setHovered(null);
              }}
            >
              Vazgeç
            </Button>
            <Button size="sm" disabled={!draft.trim()} onClick={saveDraft}>
              Feedback bırak
            </Button>
          </CardFooter>
        </Card>
      )}

      <div className="pointer-events-auto fixed right-[18px] bottom-[18px] flex items-center gap-2">
        <div className="flex min-h-11 items-center gap-1.5 rounded-full border border-white/10 bg-slate-950/95 p-1.5 shadow-[0_15px_45px_rgba(0,0,0,.35)] backdrop-blur-xl">
          <Button
            variant="ghost"
            size="sm"
            className="rounded-full px-3 text-slate-100"
            title={`${shortcutLabel(shortcut)} ile aç/kapat`}
            onClick={() => {
              setActive((value) => !value);
              setHovered(null);
              setSelection(null);
            }}
          >
            <span
              className={`size-2 rounded-full ${
                active ? "bg-blue-500 shadow-[0_0_0_4px_rgba(59,130,246,.18)]" : "bg-slate-500"
              }`}
            />
            Rehash {active ? "açık" : "kapalı"}
          </Button>
          <span
            className="grid h-7 min-w-7 place-items-center rounded-full bg-slate-800 px-2 text-[11px] font-bold text-blue-200"
            title="Gönderilmeyi bekleyen feedback"
          >
            {pending.length}
          </span>
          <Button
            size="sm"
            className="rounded-full"
            disabled={!pending.length || submitting}
            onClick={submitAll}
          >
            {submitting ? "Gönderiliyor…" : "Submit"}
          </Button>
          {feedback.length > 0 && (
            <Button
              variant="destructive"
              size="sm"
              className="rounded-full"
              title="Tarayıcı, feedback dosyası ve adapter kuyruğunu temizle"
              disabled={clearing || submitting}
              onClick={clearAll}
            >
              {clearing ? "Temizleniyor…" : "Temizle"}
            </Button>
          )}
        </div>
      </div>
      {toast && (
        <div
          className="pointer-events-none fixed bottom-[76px] left-1/2 max-w-[calc(100vw-28px)] -translate-x-1/2 rounded-lg border border-white/10 bg-slate-950 px-3.5 py-2.5 text-xs text-slate-100 shadow-xl"
          role="status"
          aria-live="polite"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

const mountedRoots = new WeakMap<HTMLElement, Root>();

export function mountCompozer(options: CompozerOverlayOptions = {}): () => void {
  const host = document.createElement("rehash-compozer");
  host.dataset.rehashCompozerHost = "true";
  const shadowRoot = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.dataset.rehashCompozerStyles = "true";
  style.textContent = shadowStyles;
  const container = document.createElement("div");
  container.dataset.rehashCompozerMount = "true";
  shadowRoot.append(style, container);
  document.body.prepend(host);
  const root = createRoot(container);
  mountedRoots.set(host, root);
  root.render(<CompozerOverlay {...options} />);

  return () => {
    mountedRoots.get(host)?.unmount();
    mountedRoots.delete(host);
    host.remove();
  };
}
