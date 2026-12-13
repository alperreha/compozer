import type { SourceLocation, SourceManifest } from "./types";

// Compiler helpers and the inspector may run in different bundles (including the IIFE).
// Weak keys let React discard props without retaining elements or component instances.
const registry = Symbol.for("@alperreha/compozer/react-owners/v1");
const shared = globalThis as typeof globalThis & {
  [registry]?: WeakMap<object, string>;
};

/** Internal JSX transform helper. React elements and props may both be frozen. */
export function trackReactCallSite<T>(element: T, id: string): T {
  const props = (element as { props?: object } | null)?.props;
  if (props && typeof props === "object") {
    (shared[registry] ??= new WeakMap()).set(props, id);
  }
  return element;
}

// React DOM development fields are optional. Never infer an owner from DOM ancestry
// or from generated JSX line numbers, which can change during Fast Refresh.
interface DevFiber {
  _debugOwner?: DevFiber | null;
  memoizedProps?: object;
  alternate?: DevFiber | null;
}

export function resolveReactSourceChain(
  element: Element,
  entries: SourceManifest["entries"],
): SourceLocation[] {
  const sites = shared[registry];
  if (!sites) return [];
  const key = Object.keys(element).find((name) => name.startsWith("__reactFiber$"));
  if (!key) return [];
  const fiber = Reflect.get(element, key) as DevFiber | undefined;
  if (!fiber) return [];
  // React keeps the initial fiber on the DOM node and swaps alternates on updates.
  const props = Reflect.get(element, key.replace("__reactFiber$", "__reactProps$"));
  const current = props && fiber.alternate?.memoizedProps === props ? fiber.alternate : fiber;
  const callers: SourceLocation[] = [];
  const seen = new Set<DevFiber>();
  let owner = current?._debugOwner;
  while (owner && !seen.has(owner)) {
    seen.add(owner);
    const id = owner.memoizedProps && sites.get(owner.memoizedProps);
    const location = id && entries[id];
    if (location && location.id === id && location.framework === "react") {
      callers.push(location);
    }
    owner = owner._debugOwner;
  }
  return callers;
}
