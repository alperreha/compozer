# Compozer

[Website](https://compozer.yazgan.xyz/) ·
[Documentation](https://compozer.yazgan.xyz/docs/) ·
[Agent instructions](https://github.com/alperreha/compozer/blob/main/packages/compozer/INSTRUCTIONS.md)

Select elements in an existing React or Solid app on Vite and copy source-aware feedback into
Copilot Chat or another AI assistant.

[![Inspect a tweet, save a note, and paste the source and requested change into an AI chat](https://compozer.yazgan.xyz/demo/compozer.gif?v=63f0b07)](https://compozer.yazgan.xyz/demo/compozer.mp4?v=63f0b07)

[Watch the 10-second demo with sound](https://compozer.yazgan.xyz/demo/compozer.mp4?v=63f0b07)

## Install in an existing app

The npm package includes `INSTRUCTIONS.md` for coding agents. Add the plugin to your existing
Vite config before the framework plugin. Leave the other plugins and app components in place.

```bash
npm install -D @alperreha/compozer
```

```ts
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { compozer } from "@alperreha/compozer/vite";

export default defineConfig({
  plugins: [
    compozer({ project: "my-app" }),
    react(),
  ],
});
```

For Solid, keep the same `compozer()` entry and replace `react()` with `solid()`. Framework detection
is automatic; `framework: "react"` or `framework: "solid"` can be set explicitly.

The pre-transform assigns each intrinsic JSX element a stable `data-compozer-id`. File paths and
source positions stay in the development server's versioned manifest at
`GET /__compozer/manifest`; they are not repeated throughout the DOM. The runtime prepends a
`<rehash-compozer>` host to `<body>`, creates an open Shadow Root, and renders its controls using native
DOM APIs and scoped CSS. Only the optional React component wrapper imports React.

## Copy notes into an AI conversation

1. Click **Inspect** or press **Cmd/Ctrl + Shift + C** and select a native element.
2. Choose **Note source** if available. Write a comment and click **Save note**. Repeat for other elements.
3. Open **Notes** to review or select notes. Check for sensitive text before sharing.
4. Click **Copy for AI** and paste the prompt into your chosen chat. The browser copies the note,
   chosen source location, component, route and original element context. It omits URL queries and fragments.

Copying requires no external service and leaves pending notes in `localStorage`. If the browser
denies clipboard access, copy the selected preview manually.

Version 0.2.0 hides **Submit** in the toolbar. The feedback API remains available.
**Clear** resets browser notes, the feedback file and the configured adapter queue.

## Target a shared component or one of its callers

**Upgrading from 0.1.0?** Run `npm install -D @alperreha/compozer@^0.2.0` and restart the
dev server. Keep your compiler and v1 manifest. **Note source** requires owner metadata
from your app. If the lookup fails or returns no callers, you can still save a note on
the native definition.

Pass `resolveSourceChain(element, definition)` to the standalone mount, `autoMountCompozer`
or the React wrapper. Return the instance's call sites nearest first, synchronously or as
a Promise. Use project-relative paths and one-based coordinates. For Vite, set
`compozer({ autoMount: false })` before mounting manually in the development entry.

```ts
import { mountCompozer, type SourceLocation } from "@alperreha/compozer";

// Register each element's owner locations from your development integration.
const owners = new WeakMap<Element, SourceLocation[]>();
const dispose = mountCompozer({
  resolveSourceChain: (element) => owners.get(element) ?? [],
  defaultSource: "nearest-caller",
});
```

Omit `defaultSource` to start at the native definition. The picker appears only with valid
callers. Switching sources keeps the same highlight and draft. The selected target follows
the note through editor navigation, preview and copying. For a call site, **Copy for AI**
asks the agent to change only that usage and keep other instances unchanged.
See the [protocol](https://github.com/alperreha/compozer/blob/main/packages/compozer/PROTOCOL.md#per-instance-call-sites) and
[React 18 + Rspack example](https://github.com/alperreha/compozer/tree/main/examples/react18-rspack).

## Manual or CDN mount

The standalone script exposes a plain JavaScript API without framework dependencies.

```html
<script src="https://unpkg.com/@alperreha/compozer@latest/dist/standalone.global.js"></script>
<script>
  const unmount = RehashCompozer.mountCompozer({
    manifestEndpoint: "/__compozer/manifest",
  });
</script>
```

This works from Svelte, Vue, Solid, vanilla JavaScript, or a static HTML page. The script mounts the
UI only. Source-aware selection still requires a compiler integration that writes
`data-compozer-id` plus a compatible manifest endpoint; the Vite plugin provides both for React and
Solid JSX today.

Adapter authors can import the shared pre-transform from `@alperreha/compozer/compiler`. The complete
version 1 DOM and manifest contract is documented in [PROTOCOL.md](https://github.com/alperreha/compozer/blob/main/packages/compozer/PROTOCOL.md).

Compozer is development-only by default. Do not expose its manifest, feedback, or editor
endpoints on an untrusted network without authentication.

[Documentation](https://compozer.yazgan.xyz/docs/) ·
[GitHub](https://github.com/alperreha/compozer)
