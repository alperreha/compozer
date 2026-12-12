import type { ElementSnapshot } from "../types";

function cssSelector(element: Element): string {
  if (element.id) return `#${CSS.escape(element.id)}`;
  const parts: string[] = [];
  let current: Element | null = element;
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

export function elementSnapshot(element: Element): ElementSnapshot {
  return {
    tag: element.tagName.toLowerCase(),
    text: ((element instanceof HTMLElement && element.innerText) || element.textContent || "")
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 240),
    selector: cssSelector(element),
  };
}

export function shortcutMatches(event: KeyboardEvent, shortcut: string): boolean {
  const parts = shortcut
    .toLowerCase()
    .split("+")
    .map((part) => part.trim());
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

export function shortcutLabel(shortcut: string): string {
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
