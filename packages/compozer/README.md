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

Drag the handle on the left to move the toolbar out of the way. Use the gear on the
right to switch between **Dark** and **Light**. On reload, the toolbar returns to the
bottom-right corner in dark mode.

1. Click **Inspect** or press **Cmd/Ctrl + Shift + C** and select a native element.
2. Choose **Note source** if available. Write a comment and click **Save note**. Repeat for other elements.
3. Open **Notes** to review or select notes. Check for sensitive text before sharing.
4. Click **Copy for AI** and paste the prompt into your chosen chat. The browser copies the note,
   chosen source location, component, route and original element context. It omits URL queries and fragments.

Copying requires no external service and leaves pending notes in `localStorage`. If the browser
denies clipboard access, copy the selected preview manually.

Compozer hides **Submit** in the toolbar. The feedback API remains available.
**Clear** resets browser notes, the feedback file and the configured adapter queue.

## Group feedback and preview spacing

In **Inspect** mode, Shift-click to add or remove elements. Shift-drag a rectangle
to include partial matches. Choose a source for each element and save one shared
comment. Drag the panel's bottom-right corner to resize it. Double-click the handle
to reset its size.

Enable the experimental **Editor** with `compozer({ styleEditor: true })` or pass
`styleEditor: true` to a manual mount. Click a single element to preview margin and
padding in pixels. **Save changes** stores the approved differences and restores the
page. **Notes** offers **Download JSON** for selected groups and spacing changes.
**Copy for AI** includes the selected targets and any approved differences.

## Target a shared component or one of its callers

React 18 and 19 development builds support automatic call sites in 0.3.0. Upgrade with
`npm install -D @alperreha/compozer@^0.5.0` and restart the development server.
Use the standard Vite setup above or keep your existing React or standalone mount.
No extra setup is required for **Copy for AI**.

Select an element inside a shared component. **Note source** lists its definition first,
then available callers from the nearest wrapper to the page. Switching keeps the draft
and highlight. Choose a caller to ask the agent to change only that usage. Each selected
element keeps its own source and original context.

Compozer uses compiler positions and React development owner metadata. Missing metadata
leaves the native definition available. Set `reactCallSites: false` in the Vite plugin or
compiler to skip React call instrumentation. For other frameworks or a custom integration,
pass `resolveSourceChain` to the browser mount to override discovery. A manual mount can
prefer the first caller with `defaultSource: "nearest-caller"`.
See the [protocol](https://github.com/alperreha/compozer/blob/main/packages/compozer/PROTOCOL.md#per-instance-call-sites)
and [React 18 + Rspack example](https://github.com/alperreha/compozer/tree/main/examples/react18-rspack).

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
