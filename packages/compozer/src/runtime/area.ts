import type { View } from "./view";

type Point = { x: number; y: number };

function rectangle(start: Point, end: Point) {
  return new DOMRect(Math.min(start.x, end.x), Math.min(start.y, end.y),
    Math.abs(end.x - start.x), Math.abs(end.y - start.y));
}

function intersecting(box: DOMRect) {
  const hits = new Set<Element>();
  for (const el of document.querySelectorAll("[data-compozer-id]")) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || r.left >= box.right || r.right <= box.left ||
        r.top >= box.bottom || r.bottom <= box.top) continue;
    const style = getComputedStyle(el);
    if (style.visibility !== "visible" || style.opacity === "0") continue;
    // A rectangle drawn inside a large page wrapper should not select the whole page.
    if (r.left < box.left && r.right > box.right && r.top < box.top && r.bottom > box.bottom) continue;
    hits.add(el);
  }
  // Prefer the innermost matches, leaving containers available by Shift-click.
  for (const el of hits) {
    for (let parent = el.parentElement; parent; parent = parent.parentElement) hits.delete(parent);
  }
  return [...hits];
}

export function setupArea(
  view: View,
  signal: AbortSignal,
  enabled: () => boolean,
  selected: () => Element[],
  commit: (elements: Element[], toggle: boolean) => void,
) {
  const options = { capture: true, signal };
  let drag: { id: number; start: Point; target?: Element; end: Point } | undefined;
  let frame = 0;
  let suppressClick = false;
  // Let the user reach targets behind the feedback panel without losing the draft.
  const revealPanel = () => view.panel.classList.remove("shift-selecting");
  window.addEventListener("keydown", (event) => {
    if (event.key === "Shift" && enabled() && !event.ctrlKey && !event.metaKey) {
      view.panel.classList.add("shift-selecting");
    }
  }, { signal });
  window.addEventListener("keyup", (event) => {
    if (event.key === "Shift") revealPanel();
  }, { signal });
  window.addEventListener("blur", revealPanel, { signal });
  const point = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY });
  function preview() {
    frame = 0;
    if (!drag) return;
    const box = rectangle(drag.start, drag.end);
    const elements = new Set([...selected(), ...intersecting(box)]);
    view.drawSelection([...elements], box);
  }
  function cancel() {
    if (!drag) return;
    cancelAnimationFrame(frame);
    frame = 0;
    if (document.documentElement.hasPointerCapture(drag.id)) {
      document.documentElement.releasePointerCapture(drag.id);
    }
    drag = undefined;
    view.drawSelection(selected());
  }
  document.addEventListener("pointerdown", (event) => {
    suppressClick = false;
    if (!enabled() || !event.shiftKey || event.button !== 0 || !event.isPrimary ||
        event.composedPath().includes(view.host)) return;
    event.preventDefault();
    event.stopPropagation();
    const target = event.composedPath().find(
      (node): node is Element => node instanceof Element && node.hasAttribute("data-compozer-id"),
    );
    document.documentElement.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, start: point(event), end: point(event), target };
    suppressClick = true;
  }, options);
  document.addEventListener("pointermove", (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    event.stopImmediatePropagation();
    drag.end = point(event);
    if (!frame && Math.hypot(drag.end.x - drag.start.x, drag.end.y - drag.start.y) >= 4) {
      frame = requestAnimationFrame(preview);
    }
  }, options);
  document.addEventListener("pointerup", (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    event.stopPropagation();
    const { start, target } = drag;
    const box = rectangle(start, point(event));
    cancel();
    if (Math.max(box.width, box.height) < 4) {
      if (target) commit([target], true);
    } else {
      commit(intersecting(box), false);
    }
  }, options);
  document.addEventListener("click", (event) => {
    if (!suppressClick || !event.detail) return;
    suppressClick = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, options);
  window.addEventListener("blur", cancel, { signal });
  document.addEventListener("pointercancel", cancel, options);
  signal.addEventListener("abort", cancel, { once: true });
  return cancel;
}
