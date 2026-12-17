# Add Compozer to an existing project

Integrate `@alperreha/compozer` into the target frontend. The user should be able to inspect an
element, save notes and copy them into an AI conversation. Keep the existing stack and build.

**React 18 and 19** with Compozer 0.3.0 can discover component call sites automatically
in development. Start with the default plugin. Verify **Note source** before adding a
custom resolver. **Copy for AI** works for both native definitions and individual callers.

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

Check the resolved package version. For group notes, panel resizing or spacing previews,
upgrade older versions to `@alperreha/compozer@^0.5.0` with the project's package manager, or use the
supplied local package. Keep compiler and runtime versions aligned. Preserve the v1
manifest, storage key and stored notes. Skip installation if already compatible.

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

## 3. Enable the caller picker for shared components

### React 18 and 19 in development

- **Vite** uses `[compozer(), react()]`. Keep automatic mounting enabled for a new setup.
  Existing manual mounts, including `CompozerOverlay` and the standalone runtime, also
  support automatic discovery. Keep one mount. No React-specific callback is required.
- **Existing Nx/Rspack integration** — run `transformJsxSource` with `framework: "react"`
  before JSX compilation on the shared component, wrappers and pages. Preserve all
  manifest entries, even from files with no native tags. The development bundler must
  resolve `@alperreha/compozer/react-owners`. See the
  [React 18 recipe](https://github.com/alperreha/compozer/tree/main/examples/react18-rspack).
- Restart the dev server. Inspect a nested component in the app. For example, a div created
  by `TBPFlex` inside `Section` on the `ConsoleOverrides` page should offer
  **TBPFlex → Section → ConsoleOverrides** in **Note source**.
  The default selection is the definition. Select the page to target that page alone.
- If callers are missing, check the React development build, plugin order, transformed
  files, v1 manifest and any existing resolver. A custom `resolveSourceChain` overrides
  automatic discovery even when it returns no results. Preserve intentional overrides.
  A Vite or compiler option of `reactCallSites: false` disables React call instrumentation.
  When no reliable caller is available, keep the native source and report the limitation.

### Optional custom integrations

For Solid, generic JSX or an app with its own owner data, pass
`resolveSourceChain(element, definition)` to the browser mount. With Vite, switch to
`autoMount: false` only when adding a manual mount. Preserve the existing development
guard, base-prefixed endpoints and cleanup. Return an array or Promise of locations,
nearest caller first. Omit the definition. Use project-relative files, one-based lines
and columns and the component containing the JSX call. Check original JSX positions
after transforms. Follow component ownership, including wrappers without DOM nodes.
Never infer callers from DOM parents or cache by the shared native ID.
Set `defaultSource: "nearest-caller"` on a manual mount to start at the first valid caller.

### Check what the agent receives

**Note source** lists the definition and available callers. **Save note** records
the chosen location for each selected element. **Copy for AI** includes that target, the original
element and route, and the comment. The full chain stays in the picker. For example,
selecting the page for the nested instance produces this excerpt.

```text
- Source: src/ConsoleOverrides.tsx:7:7
- Component: ConsoleOverrides (react)
- Scope: Edit this call site. Keep other uses of the shared component unchanged.
```

The scope line appears only for a call site. Previously saved notes keep their original
targets. To target a different usage, inspect that instance and save a new note.

### Group notes and optional spacing previews

Group selection and panel resizing are available by default in 0.5.0. Verify Shift-click
and Shift-drag on two elements. In **Copy for AI**, apply the shared instruction to each
listed target and respect its individual source scope.

If the user requests spacing previews, set `styleEditor: true` on the existing Vite plugin
for automatic mounting, or on the existing browser mount or React wrapper. Inspect a
single element, change padding, and check that saving restores the page. Treat approved
before/after values as visual targets. Preserve responsive behavior and use the app's
existing styling conventions. Review **Notes** and **Download JSON** in a test context.

## 4. Verify and report

1. Restart the existing dev command. Load an app route and confirm there is one Inspect button.
2. Choose Inspect, hover and click a native element. Match its displayed file, line and
   column against the original JSX. Check the v1 manifest at the Vite base plus
   `__compozer/manifest` if the source is missing.
3. For call-site selection, inspect two uses of a shared component, one through a wrapper. Type a draft,
   switch **Note source** and check that the highlight and draft stay in place. Save separate
   notes. Confirm the chosen file, line, column and component for each note, with the original
   element and route. Check that the prompt limits edits to the selected call site and that
   the earlier note keeps its own target. Confirm that an empty or failed lookup still
   allows saving a note on the definition.
4. In a clean browser context, save a test note. Open Notes and check the prompt preview.
   Verify Copy for AI in an isolated clipboard when available. Check that copying leaves
   the note pending and does not post feedback. **Submit** stays hidden and the feedback
   API remains available. Never send or clear user notes.
5. Run the app's own build and relevant checks. Confirm the production HTML and client
   scripts contain no injected inspector, `data-compozer-id` or Compozer development URLs.
6. Report the app, changed files, commands, local URL, available sources and any checks you could not run.
   Explain Inspect → Note source (when available) → Save note → Copy for AI.
   When implementing a call-site note, keep the change local to that usage and verify other
   instances remain unchanged.
