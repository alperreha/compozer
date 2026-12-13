# Compozer implementation plan

**Goal** A developer adds `compozer()` to a Vite app, inspects an element, checks its source,
leaves a note and finds the note on the same item after a reload. React, Solid, generic JSX and
the planned Svelte integration share one native JavaScript runtime.

All package code, interface text, comments, examples and documentation are in English.
Keep the first release in one npm package. Phases 1–5 cover that release. MCP and additional
compiler integrations can follow independently.

## Baseline and compatibility

On December 12, 2026, the original build passed 10 tests, workspace type checks and the package
build. The original ESM standalone file measured 255,793 bytes or 78,235 bytes with Node's
`gzipSync`. Compare both sizes after runtime changes.

| Area | Compatibility requirement |
| --- | --- |
| [Compiler](../packages/compozer/src/compiler/core.ts) | The same relative file and one-based coordinates produce the same opaque ID. |
| [Vite](../packages/compozer/src/vite.ts) | Preserve development injection, the v1 manifest, editor URLs and JSON feedback endpoints. |
| [Inspector](../packages/compozer/src/runtime/) | Keep Shadow DOM, selection, shortcuts, local drafts, submission, clearing and editor navigation. |
| [VS Code](../packages/vscode-adapter/src/agent-adapter.ts) | Preserve source location, DOM context, project and feedback IDs. |

## One runnable example per adapter

Every supported adapter needs an app in `examples/<adapter>-vite/`. Include a port, a
`pnpm dev:<adapter>` command, [manual checks](../examples/README.md) and browser tests
in the same change as the adapter.

| Status | Example | Scenario |
| --- | --- | --- |
| Available | [React](../examples/react-vite/) | Select nested content and locate the component file |
| Available | [Solid](../examples/solid-vite/) | Vote from a list and inspect dynamically rendered text |
| Available | [Generic JSX](../examples/jsx-vite/) | Mount manually and intercept clicks on native DOM elements |
| Phase 4 | `examples/svelte-vite/` | Inspect conditional blocks and repeated elements |
| Phase 6 | `examples/vue-vite/` | Locate a template line in a single-file component |
| Phase 6 | `examples/html-vite/` | Match a static tag to its original HTML file |

Run all examples with `pnpm dev:examples`. Build them with `pnpm build:examples`.
The [browser suite](../e2e/inspect.spec.ts) uses isolated ports and intercepts feedback and
editor requests so tests cannot submit notes to a live editor.

## 1. Establish regression coverage

- [x] Run selection and note tests on the original React overlay and the native replacement.
- [x] Check hover, selection, editor request coordinates, local saving, reload, failed submission,
      retry and clearing in Chromium. Check shortcuts and Escape in DOM tests.
- [x] Verify default production output excludes IDs, inspector code and development endpoints.
      The explicit `enabled` option overrides the default. A static deployment still needs a
      compatible manifest and backend.
- [ ] Add a lazy React component, a repeated button and a navigation link. Verify navigation
      works outside inspection and stops during selection. Exercise the real feedback endpoint
      against a temporary store with the editor adapter disabled.

**Acceptance** All examples pass the same interaction checks without changing the developer's notes.

## 2. Ship the native DOM inspector

Depends on the interaction tests in phase 1.

- [x] Move selection, storage, editor requests and submission out of React hooks. Keep
      `mountCompozer`, `autoMountCompozer`, ESM, IIFE and the optional React lifecycle wrapper.
- [x] Create one body-level host and isolate controls and CSS in its Shadow Root. Render source
      metadata as text. Keep the toolbar interactive while the highlight passes through clicks.
- [x] Resolve the nearest marked HTML or SVG element via the event path. Handle scroll, resize,
      stale responses and missing source entries. Dispose listeners and timers on unmount.
- [x] Run the standalone script without a framework, check both source maps for React imports
      and compare bundle sizes to the baseline.
- [ ] Extend browser coverage to narrow screens, nested scroll containers and an HMR cycle
      with an open draft.

**Acceptance** All supported frameworks use the same browser module. Manual mount, cleanup
and remount leave a single inspector and no stale event handlers.

## 3. Share source registration across compiler adapters

Depends on phase 1 and can run alongside phase 2.

- [x] Extract ID generation, path normalization, location validation and manifest collection
      into the compiler core. Preserve the original JSX hash and the [v1 protocol](../packages/compozer/PROTOCOL.md).
- [x] Expose `CompilerAdapter`, `TransformContext`, `transformWithAdapter` and `jsxAdapter`
      through `@alperreha/compozer/compiler`. Preserve `transformJsxSource` and `transformReactSource`.
- [x] Check Vite's `compilerAdapters` in order before JSX. Keep the existing editor `adapter`
      option independent. Filter paths outside the project, dependencies, virtual modules and
      excluded files. Test external registration and replacement or removal of manifest entries.
- [x] Refresh the injected client's manifest after Vite updates. Dispose the virtual client on HMR.
- [ ] Exercise a real file rename in a running development server with a browser attached.

Each adapter parses original source before framework compilation, registers native opening tags
with `context.registerSource`, writes the returned ID and preserves the source map.
Do not add paths to markup or depend on custom components forwarding props.

**Acceptance** Equivalent JSX still resolves to the original file, line and column. A custom
adapter works without editing Vite's implementation, and removed source locations disappear.

## 4. Add Svelte support

Depends on phases 2 and 3.

- [ ] Load the Svelte compiler only for Svelte projects. Instrument native template tags and
      skip scripts, styles, components and directives. Preserve original locations and maps.
- [ ] Add `examples/svelte-vite` with `[compozer(), svelte()]`. Verify React and Solid builds
      still work without Svelte installed.
- [ ] Cover conditional blocks, `{#each}`, SVG, lazy components and HMR. Compare server and
      client IDs and confirm hydration leaves the inspector outside the application root.

**Acceptance** The shared browser tests identify the correct source in every example without
framework-specific selection branches.

## Clipboard handoff

- [x] Let users choose saved notes and preview their prompt. Keep the existing note schema.
- [x] Copy source coordinates, element context and each corresponding request into Markdown.
      Exclude URL queries and fragments. Offer manual copy when the Clipboard API fails.
- [x] Ship English agent installation instructions with npm and the documentation website.

Copy for AI is the default handoff. SQLite and MCP are outside the initial implementation.
Keep JSON submission and VS Code forwarding optional.

## Feature request · Select a component call site for notes and Copy for AI

Reported with React 18 and an Nx/Rspack integration using the compiler and standalone exports.
Two uses of a shared component point to the same native definition. A developer needs to
target the page or an intermediate owner when the requested edit applies to one usage.

- [x] Resolve owners per clicked element, preserve the shared manifest, and keep the native
      definition available even if metadata is missing or the lookup fails.
- [x] Preserve the draft, highlight and earlier notes when changing targets.
- [x] Use the chosen component and exact coordinates in editor navigation, Notes, preview,
      Copy for AI and optional submission. Preserve the original element and route.
- [x] Cover wrappers without DOM nodes, same-line columns, async cancellation and clipboard
      behavior without submission. See the [browser test](../e2e/inspect.spec.ts) and
      [resolver tests](../packages/compozer/test/source-chain.test.ts).

## 5. Restore notes to the right DOM instance

Depends on phases 2 and 3. Verify against phase 4 before release.

| Identity | Purpose |
| --- | --- |
| `feedback.id` | Durable note ID and submission deduplication |
| `sourceId` | A source location shared by repeated instances and subject to line changes |
| In-memory `WeakMap<Element, …>` | Current live DOM instance |
| `element.instanceKey` | Optional stable application key, proposed as `data-compozer-key` |
| Project, page, selector and text | Supporting evidence when restoring a note |

- [ ] Add optional source and instance keys with compatibility tests for existing JSON and drafts.
- [ ] Merge server notes and local drafts by ID within the project and page. Group numbered pins
      in the Shadow Root and show a note list.
- [ ] Prefer source plus stable key after reordering. Without a key require a unique, consistent
      match. Never rely on list position alone. Retain ambiguous notes for manual reattachment.
- [ ] Test submission, retry and clearing across browser storage, JSON and the editor queue.
      Track resolution separately from submission status.

**Acceptance** Annotate the second of two products, reverse the order and reload. The pin follows
the same product. Removing it or introducing ambiguity must never move its note to another product.

## 6. Expose notes through MCP and extend compiler coverage

MCP depends on phase 5. Further framework support depends on phases 3 and 4.

- [ ] Separate storage from Vite middleware. Add local project-scoped `list_feedback`,
      `get_feedback` and `update_feedback_status` tools. Test concurrent submissions and updates.
- [ ] Synchronize the `open → in_progress → resolved → verified` workflow between browser and
      editor while preserving note IDs and delivery status.
- [ ] Add Vue SFC and static HTML adapters with examples and shared tests. Evaluate Webpack
      integration through the same compiler API.

## Release checks

- [ ] Run `pnpm build`, `pnpm typecheck`, `pnpm test` and `pnpm test:browser` on the release candidate.
- [ ] Verify manual and automatic mounting, clean production builds and trusted development endpoints.
- [ ] Update the workspace and package guides, protocol, example matrix, SSR limits, stable keys,
      website and changeset. Run `pnpm docs:build` and `pnpm --filter @alperreha/compozer pack:check`.
