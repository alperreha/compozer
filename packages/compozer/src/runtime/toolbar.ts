export function setupToolbar(shadow: ShadowRoot, closeNotes: () => void) {
  const toolbar = shadow.getElementById("toolbar")!;
  const handle = shadow.getElementById("move")!;
  const settings = shadow.getElementById("settings")!;
  const menu = shadow.getElementById("preferences")!;
  const notes = shadow.getElementById("notes")!;
  const container = toolbar.parentElement!;
  const controller = new AbortController();
  const { signal } = controller;
  const gap = 8;
  let position: { x: number; y: number } | undefined;
  let drag: { id: number; dx: number; dy: number } | undefined;

  function clamp(value: number, limit: number) {
    return Math.max(gap, Math.min(value, limit - gap));
  }

  function layout() {
    if (position) {
      toolbar.style.left = clamp(position.x, innerWidth - toolbar.offsetWidth) + "px";
      toolbar.style.top = clamp(position.y, innerHeight - toolbar.offsetHeight) + "px";
    }
    const popup = !menu.hidden ? menu : !notes.hidden ? notes : null;
    if (!popup) return;
    const rect = toolbar.getBoundingClientRect();
    const above = rect.top - gap * 2;
    const below = innerHeight - rect.bottom - gap * 2;
    const upward = above >= popup.scrollHeight + 2 || above >= below;
    popup.style.maxHeight = Math.max(0, upward ? above : below) + "px";
    popup.style.left = clamp(rect.right - popup.offsetWidth, innerWidth - popup.offsetWidth) + "px";
    popup.style.top = (upward ? rect.top - gap - popup.offsetHeight : rect.bottom + gap) + "px";
  }

  function closeSettings() {
    menu.hidden = true;
    settings.setAttribute("aria-expanded", "false");
  }

  handle.onpointerdown = (event) => {
    if (event.button !== 0 || !event.isPrimary || drag) return;
    const rect = toolbar.getBoundingClientRect();
    handle.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, dx: event.clientX - rect.left, dy: event.clientY - rect.top };
  };
  handle.onpointermove = (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    position = { x: event.clientX - drag.dx, y: event.clientY - drag.dy };
    layout();
  };
  handle.onlostpointercapture = () => { drag = undefined; };
  handle.onkeydown = (event) => {
    const directions: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
    };
    if (!Object.hasOwn(directions, event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    const [dx, dy] = directions[event.key];
    const rect = toolbar.getBoundingClientRect();
    position = { x: rect.left + dx * 16, y: rect.top + dy * 16 };
    layout();
  };

  settings.onclick = () => {
    if (!menu.hidden) return closeSettings();
    closeNotes();
    settings.setAttribute("aria-expanded", "true");
    menu.hidden = false;
    layout();
    menu.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
  };
  const themes = menu.querySelectorAll<HTMLButtonElement>("button");
  for (const button of themes) {
    button.onclick = () => {
      container.dataset.theme = button.value;
      for (const choice of themes) choice.setAttribute("aria-pressed", String(choice === button));
      closeSettings();
      settings.focus();
    };
  }
  document.addEventListener("pointerdown", (event) => {
    if (menu.hidden) return;
    const path = event.composedPath();
    if (!path.includes(menu) && !path.includes(settings)) closeSettings();
  }, { capture: true, signal });
  window.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || menu.hidden) return;
    event.stopImmediatePropagation();
    closeSettings();
    settings.focus();
  }, { capture: true, signal });
  window.addEventListener("resize", layout, { signal });
  const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(layout);
  observer?.observe(toolbar);
  observer?.observe(notes);

  return {
    showNotes() {
      closeSettings();
      notes.hidden = false;
      layout();
    },
    destroy() {
      controller.abort();
      observer?.disconnect();
    },
  };
}
