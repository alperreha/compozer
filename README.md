# Compozer

[Website](https://compozer.yazgan.xyz/) ·
[Documentation](https://compozer.yazgan.xyz/docs/) ·
[Agent installation instructions](./packages/compozer/INSTRUCTIONS.md) ·
[Adapters and Node.js](https://compozer.yazgan.xyz/docs/adapters/)

Select an element in a running app, find the file and line that rendered it, and leave a note
for a developer or coding agent. Compozer supports React, Solid and generic JSX on Vite.
The inspector uses native browser APIs and renders its controls inside a Shadow Root.

[![Inspect a tweet, save a note, and paste the source and requested change into an AI chat](./website/static/demo/compozer.gif)](https://compozer.yazgan.xyz/demo/compozer.mp4?v=63f0b07)

[Watch the 10-second demo with sound](https://compozer.yazgan.xyz/demo/compozer.mp4?v=63f0b07)

## Try it locally

Use Node.js 22 and pnpm. Run these commands from the repository root.

```sh
pnpm install
pnpm build
pnpm dev:examples
```

Open [React](http://localhost:5173), [Solid](http://localhost:5174) or
[JSX with native DOM](http://localhost:5175). To run just one, use `pnpm dev:react`,
`pnpm dev:solid` or `pnpm dev:jsx`. The default `pnpm dev` starts React.
Each of these commands also starts [local documentation](http://localhost:3000/docs/).

1. Click **Inspect** in the bottom right. The default shortcut is **Cmd/Ctrl + Shift + C**.
   Some browsers reserve it for DevTools.
2. Hover over a component and click an element to lock the selection.
3. Choose **Note source** when available. Use **Open in editor** to jump to that source in
   VS Code, or write a comment and click **Save note**. Notes stay in browser storage.
4. Click **Copy for AI** and paste the Markdown into Copilot Chat or another agent. Open
   **Notes** to select a subset and preview the text. Copying never submits notes.

Drag the six dots on the left to move the toolbar, or focus the handle and use the arrow
keys. Use **Settings** on the right to switch between **Dark** and **Light**. Reloading
restores the dark theme and bottom-right position.

**Clear** removes the browser queue and clears the project's feedback file. When configured,
the server also asks the editor adapter to clear its queue.

See the [example guide](./examples/README.md) and [implementation plan](./docs/implementation-plan.md).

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

## Target one use of a shared component

Inspect **Direct** and **Via Section** in the React example. They share a native definition.
On **Via Section**, start a note and switch **Note source** from `TBPFlex` to `Section` or
`CallSites`. Your draft and highlight stay in place. **Copy for AI** includes the selected
component, file, line and column, keeps the original route and element for context, and asks
the agent to leave other uses unchanged when you choose a call site.

**React 18 and 19** support automatic call-site selection in development starting with
0.3.0. Upgrade with `npm install -D @alperreha/compozer@^0.5.0` and restart Vite.
Keep the standard plugin setup below. The inspector uses the native definition when
no caller is available. A custom [`resolveSourceChain`](./packages/compozer/PROTOCOL.md#per-instance-call-sites)
takes precedence. See the [React 18 + Rspack recipe](./examples/react18-rspack/) for other bundlers.

## Add Compozer to an app

```sh
npm install -D @alperreha/compozer
```

In an existing Vite project keep your current plugins, routes, aliases and app entry point.
Insert Compozer before the framework plugin so it receives the original JSX. Give a coding agent
[INSTRUCTIONS.md](./packages/compozer/INSTRUCTIONS.md) to handle installation and verification.

```ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { compozer } from "@alperreha/compozer/vite";

export default defineConfig({
  plugins: [compozer({ project: "my-app" }), react()],
});
```

For Solid, import `solid` from `vite-plugin-solid` and use `[compozer(), solid()]`.
Set `framework` to `"react"`, `"solid"` or `"jsx"` to override automatic detection.
The plugin defaults to Vite's development server. Keep its endpoints on a trusted local network.

## How it works

- The [compiler](./packages/compozer/src/compiler/core.ts) derives each `data-compozer-id`
  from the project-relative file and one-based source coordinates. The JSX adapter marks native
  tags and skips component props. A list can render several DOM nodes with the same source ID.
- The [Vite plugin](./packages/compozer/src/vite.ts) serves a [versioned manifest](./packages/compozer/PROTOCOL.md)
  at `GET /__compozer/manifest`. It accepts custom `compilerAdapters` before the built-in JSX adapter.
- The [runtime](./packages/compozer/src/runtime/) resolves IDs, highlights elements and stores notes
  with the page URL, selector and text snapshot. These snapshots provide context and may change
  after a rerender. Cross-frame selection and persistent visual pins are outside the current scope.
- The server merges submitted notes by ID at `POST /__compozer/feedback`. The default output is
  `.compozer/feedback.json`. Use separate storage and authentication for shared deployments.

### Manual mounting

Use `compozer({ autoMount: false })` when mounting manually. The ESM and IIFE builds use the same
native DOM implementation. The optional `@alperreha/compozer/react` component wraps its lifecycle.

```js
if (import.meta.env.DEV) {
  const { mountCompozer } = await import("@alperreha/compozer");
  const unmount = mountCompozer();
  import.meta.hot?.dispose(unmount);
}
```

Source inspection requires instrumented markup and a matching manifest. See the
[package guide](./packages/compozer/README.md) for the script tag version.

### VS Code integration

The optional [VS Code adapter](./packages/vscode-adapter/README.md) listens on
`127.0.0.1:47321`. The toolbar hides **Submit** in this release. For batches posted to the
feedback API, Vite saves notes before forwarding them. Use `action: "queue"` to collect
notes or `action: "generate"` to start a Copilot Chat conversation.

```ts
compozer({
  adapter: {
    url: "http://127.0.0.1:47321/compozer/feedback",
    token: process.env.COMPOZER_ADAPTER_TOKEN,
    action: "queue",
  },
})
```

## Contributing

Write code, comments, user-facing text, examples, documentation and changesets in English.
Include a runnable example and browser coverage for every supported framework adapter.

| Command | Purpose |
| --- | --- |
| `pnpm build` | Build the package and VS Code extension |
| `pnpm typecheck` | Check the TypeScript workspaces |
| `pnpm test` | Run unit tests |
| `pnpm exec playwright install chromium` | Install the browser for end-to-end tests |
| `pnpm test:browser` | Run the examples against the built package with isolated feedback requests |
| `pnpm build:examples` | Build the package and all example applications |
| `pnpm docs:dev` / `pnpm docs:build` | Preview or build the Docusaurus site in `website` |

For releases, run `pnpm changeset`, then `pnpm version-packages` and
`pnpm --filter @alperreha/compozer pack:check`. Maintainers can publish with `pnpm release`
or the GitHub Release workflow. The documentation workflow deploys the site from `main`.
