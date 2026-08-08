# Rehash Compozer

Source-aware visual feedback for React and Solid applications running on Vite.

```bash
pnpm add -D @rehash/compozer
```

```ts
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { compozer } from "@rehash/compozer/vite";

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
`<rehash-compozer>` host to `<body>`, creates an open Shadow Root, and mounts its self-contained React
UI inside it. The host app does not need React, Tailwind, or shadcn/ui.

Press `Command + Shift + C` on macOS or `Ctrl + Shift + C` on Windows/Linux. Drafts are stored in
`localStorage`; **Submit** persists them to `.compozer/feedback.json` through Vite middleware.
When the localhost VS Code adapter is configured, the same Submit starts a new Copilot Chat agent
conversation with the feedback file and source locations. **Temizle** clears browser state, the JSON
file, and the adapter queue together.

## Manual or CDN mount

The published standalone file bundles React and React DOM and exposes a plain JavaScript API:

```html
<script src="https://unpkg.com/@rehash/compozer@latest/dist/standalone.global.js"></script>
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

Adapter authors can import the shared pre-transform from `@rehash/compozer/compiler`. The complete
version 1 DOM and manifest contract is documented in [PROTOCOL.md](./PROTOCOL.md).

Rehash Compozer is development-only by default. Do not expose its manifest, feedback, or editor
endpoints on an untrusted network without authentication.

[Documentation](https://alperreha.github.io/compozer/) ·
[GitHub](https://github.com/alperreha/compozer)
