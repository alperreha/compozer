# Add Compozer to an existing project

Integrate `@alperreha/compozer` into the target frontend. The user should be able to inspect an
element, save notes and copy them into an AI conversation. Keep the existing stack and build.

## 1. Identify the app

- Read the workspace instructions, package manifests, lockfile, dev script and bundler config.
  In a monorepo, work in the frontend package that actually serves the page.
- Check the project's Node version against its installed Vite version. The package declares
  Node >=18 and Vite >=5. Use the host project's stricter requirements.
- The built-in path handles Vite client apps with React, Solid or generic JSX in .jsx or .tsx
  files under the Vite root. It needs Vite to process index.html for automatic mounting.
- If the app already uses the compiler and standalone exports (for example, Nx with Rspack),
  preserve the transform, v1 manifest, endpoints and cleanup. Check the package version in
  step 2, then skip the Vite configuration and continue to step 3.
- For other bundlers without an integration, server-only Node, Vue/Svelte templates or an SSR framework with custom
  HTML handling, explain the gap. Do not change frameworks or claim source mapping from
  a script tag alone. A custom integration needs source IDs and a matching manifest.

## 2. Make the smallest change

If Compozer is already installed, check the resolved version. For a 0.1.x project that needs
call-site selection, upgrade the existing dependency to `@alperreha/compozer@^0.2.0` using
the same package manager and workspace. Keep the compiler, v1 manifest and stored notes.
Skip installation if the installed version already supports the requested workflow.

For a new Vite integration, install the package as a dev dependency using the app's existing package manager. Choose one.

```sh
npm install -D @alperreha/compozer
pnpm add -D @alperreha/compozer
yarn add -D @alperreha/compozer
```

If the user supplied a local npm tarball, use its path instead of the registry name.
Preserve the lockfile format and existing plugin options.

In the existing ESM Vite configuration import the named plugin once.

```ts
import { compozer } from "@alperreha/compozer/vite";
```

Insert `compozer()` immediately before the framework transform in the existing plugins array.
Keep all other plugins, aliases, base paths, server settings and conditional branches.

```ts
// React
plugins: [compozer(), react()]

// Solid
plugins: [compozer(), solid()]

// Generic JSX with an existing JSX factory
plugins: [compozer({ framework: "jsx" })]
```

If a Vite config is loaded as CommonJS and rejects the ESM import, use an ESM config
extension (.mts or .mjs) and update explicit config references. Avoid changing the package's
module mode globally. Preserve an existing Compozer integration and avoid duplicate mounts.

Leave development-only defaults in place. Do not add runtime imports to components, a database,
MCP, an editor receiver, credentials or AI SDKs. Add `.compozer/` to the app's gitignore if
needed for optional JSON submissions. Keep the dev server local.

## 3. Support shared components when owner metadata is available

Since 0.2.0, `CompozerOverlayOptions` accepts `resolveSourceChain`. The picker is opt-in.
Keep definition-only inspection when the app cannot provide reliable ownership data.

For an existing standalone mount, merge the options below into that mount. In Vite, use
`compozer({ autoMount: false })` only when adding a manual development mount. Keep the compiler
enabled, preserve base-prefixed endpoints, and dispose the mount during hot reload.

```ts
// Use the app's own development metadata provider in place of readOwnerLocations.
const dispose = mountCompozer({
  resolveSourceChain: (element, definition) => readOwnerLocations(element, definition),
  defaultSource: "nearest-caller",
});
```

- Resolve the clicked Element on each selection. Two elements can share a native ID.
  Follow component owners, including wrappers with no DOM node. Do not infer callers from
  DOM parents, cache them by ID or change the manifest.
- Return an array or Promise of call sites ordered nearest first. Each entry needs a
  project-relative file, one-based line and column, and the component containing the JSX
  call. Map generated positions to original source. Keep different columns on the same line.
- Compozer adds the definition first. Omit `defaultSource` to select it initially. Prefer
  `"nearest-caller"` when the workflow targets one usage. Return an empty array when unknown.
  See the [React 18 and Rspack example](https://github.com/alperreha/compozer/tree/main/examples/react18-rspack).

## 4. Verify and report

1. Restart the existing dev command. Load an app route and confirm there is one Inspect button.
2. Choose Inspect, hover and click a native element. Match its displayed file, line and
   column against the original JSX. Check the v1 manifest at the Vite base plus
   `__compozer/manifest` if the source is missing.
3. With a resolver, inspect two uses of a shared component, one through a wrapper. Type a draft,
   switch **Note source** and check that the highlight and draft stay in place. Save separate
   notes. Confirm the chosen file, line, column and component for each note, with the original
   element and route. Check that the prompt limits edits to the selected call site and that
   the earlier note keeps its own target. Confirm that an empty or failed lookup still
   allows saving a note on the definition.
4. In a clean browser context, save a test note. Open Notes and check the prompt preview.
   Verify Copy for AI in an isolated clipboard when available. Check that copying leaves
   the note pending and does not post feedback. In 0.2.0, **Submit** is hidden and the feedback
   API remains available. Never send or clear user notes.
5. Run the app's own build and relevant checks. Confirm the production HTML and client
   scripts contain no injected inspector, `data-compozer-id` or Compozer development URLs.
6. Report the app, changed files, commands, local URL, available sources and any checks you could not run.
   Explain Inspect → Note source (when available) → Save note → Copy for AI.
   When implementing a call-site note, keep the change local to that usage and verify other
   instances remain unchanged.
