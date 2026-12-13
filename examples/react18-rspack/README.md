# React 18 with an existing Rspack integration

This is a development-only resolver for an app that already uses the Compozer compiler,
a v1 manifest, and the standalone inspector. For an Nx workspace, use the same source root
as the existing compiler integration. Keep the existing builder and manifest endpoints. Copy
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
