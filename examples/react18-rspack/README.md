# React 18 with an existing Rspack integration

## Automatic discovery in 0.3.0

Keep the existing Nx builder, v1 manifest endpoint and inspector. Upgrade the compiler
and runtime together. In development, run `transformJsxSource` with `framework: "react"`
before the JSX transform on all relevant pages, wrappers and native definitions.
Merge every returned manifest entry, including entries from components that only render
other components. Let Rspack resolve `@alperreha/compozer/react-owners` from the package.

Use the existing standalone or React mount without a custom callback for automatic
discovery. Restart the dev server, select a wrapped element and check **Note source**
against the original JSX. Older callbacks take precedence when present.

## Optional React 18 override for 0.2.x or custom metadata

Use this development-only example when the compiler cannot instrument callers and
the React source metadata matches the original JSX. For an Nx workspace, use the same
source root as the existing compiler integration. Copy
[resolveSourceChain.ts](./resolveSourceChain.ts) into the app and update its existing mount.

```ts
import { mountCompozer } from "@alperreha/compozer/standalone";
import { createReact18Resolver } from "./resolveSourceChain";

const resolveSourceChain = createReact18Resolver((name) => {
  // This example uses an Nx workspace root with apps/ and libs/ directories.
  // Adjust the mapping to match the root and filenames in your manifest.
  const path = name.replaceAll("\\", "/");
  if (path.includes("/node_modules/")) return;
  return path.match(/(?:^|\/)((?:apps|libs)\/.+)$/)?.[1];
});

const dispose = mountCompozer({
  resolveSourceChain,
  defaultSource: "nearest-caller",
});
```

Use the same base paths, storage key and cleanup hook as the original mount. Enable JSX
development metadata in the existing React transform. Inspect a shared component rendered
directly and through a wrapper. Check every file, line and column against the original JSX.
If a transform reports generated positions, map them back to the original source before
returning them. Supply a project-specific path mapper and skip files outside the project.

The example reads private React 18 development fields. They can be absent or change between
versions. Prefer your own owner metadata when available. Test the integration after upgrading
React. Without usable call sites the inspector still offers the native definition. No React
internals are required by the Compozer runtime.
