import type { SourceLocation } from "@alperreha/compozer/standalone";

// Optional host adapter for React 18 development builds with JSX source metadata.
// These fields are private to React. Keep this code out of production and the shared runtime.
interface DevOwner {
  _debugOwner?: DevOwner;
  _debugSource?: { fileName: string; lineNumber: number; columnNumber: number };
  type?: { displayName?: string; name?: string };
}

export function createReact18Resolver(toProjectFile: (path: string) => string | undefined) {
  return (element: Element): SourceLocation[] => {
    const key = Object.keys(element).find((name) => name.startsWith("__reactFiber$"));
    if (!key) return [];
    const fiber = Reflect.get(element, key) as DevOwner | undefined;
    const sites: SourceLocation[] = [];
    const seen = new Set<DevOwner>();
    // The host element already has a definition in the manifest. Start at its creator.
    let child = fiber?._debugOwner;
    while (child && !seen.has(child)) {
      seen.add(child);
      const location = child._debugSource;
      const owner = child._debugOwner;
      const component = owner?.type?.displayName || owner?.type?.name;
      if (location && component) {
        const file = toProjectFile(location.fileName);
        if (file) {
          sites.push({
            file,
            line: location.lineNumber,
            column: location.columnNumber,
            component,
            framework: "react",
          });
        }
      }
      child = owner;
    }
    return sites;
  };
}
