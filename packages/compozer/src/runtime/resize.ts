/** Keep a custom size for this mount, including across tab and selection changes. */
export function setupResize(panel: HTMLFormElement) {
  const handle = panel.querySelector<HTMLButtonElement>("#resize-panel")!;
  let drag: { id: number; x: number; y: number; rect: DOMRect } | undefined;

  function fit(left: number, top: number) {
    panel.style.left = Math.max(12, Math.min(left, innerWidth - panel.offsetWidth - 12)) + "px";
    panel.style.top = Math.max(12, Math.min(top, innerHeight - panel.offsetHeight - 12)) + "px";
  }

  function resize(rect: DOMRect, dx: number, dy: number) {
    panel.style.width = Math.min(innerWidth - 24, Math.max(280, rect.width + dx)) + "px";
    panel.style.height = Math.min(innerHeight - 24, Math.max(220, rect.height + dy)) + "px";
    fit(rect.left, rect.top);
  }

  handle.onpointerdown = (event) => {
    if (event.button !== 0 || !event.isPrimary || drag) return;
    event.preventDefault();
    handle.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, rect: panel.getBoundingClientRect() };
  };
  handle.onpointermove = (event) => {
    if (drag?.id !== event.pointerId) return;
    resize(drag.rect, event.clientX - drag.x, event.clientY - drag.y);
  };
  handle.onlostpointercapture = () => { drag = undefined; };
  handle.onkeydown = (event) => {
    const dx = Number(event.key === "ArrowRight") - Number(event.key === "ArrowLeft");
    const dy = Number(event.key === "ArrowDown") - Number(event.key === "ArrowUp");
    if (!dx && !dy) return;
    event.preventDefault();
    event.stopPropagation();
    resize(panel.getBoundingClientRect(), dx * 16, dy * 16);
  };
  function reset() {
    const { left, top } = panel.getBoundingClientRect();
    panel.style.removeProperty("width");
    panel.style.removeProperty("height");
    fit(left, top);
  }
  handle.ondblclick = reset;
  handle.onclick = (event) => { if (event.detail === 0) reset(); };
}
