# Add Compozer to an existing project

Integrate `@alperreha/compozer` into the target frontend. The user should be able to inspect an
element, save notes and copy them into an AI conversation. Keep the existing stack and build.

## 1. Identify the app

- Read the workspace instructions, package manifests, lockfile, dev script and Vite config.
  In a monorepo, work in the frontend package that actually serves the page.
- Check the project's Node version against its installed Vite version. The package declares
  Node >=18 and Vite >=5. Use the host project's stricter requirements.
- The built-in path handles Vite client apps with React, Solid or generic JSX in .jsx or .tsx
  files under the Vite root. It needs Vite to process index.html for automatic mounting.
- For another bundler, server-only Node, Vue/Svelte templates or an SSR framework with custom
  HTML handling, explain the gap. Do not change frameworks or claim source mapping from
  a script tag alone. A custom integration needs source IDs and a matching manifest.

## 2. Make the smallest change

Install the package as a dev dependency using the app's existing package manager. Choose one.

```sh
npm install -D @alperreha/compozer
pnpm add -D @alperreha/compozer
yarn add -D @alperreha/compozer
```

If the user supplied a local npm tarball, use its path instead of the registry name.
Preserve the lockfile format and existing plugin options. Skip installation if already present.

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

## 3. Verify and report

1. Restart the existing dev command. Load an app route and confirm there is one Inspect button.
2. Choose Inspect, hover and click a native element. Match its displayed file, line and
   column against the original JSX. Check the v1 manifest at the Vite base plus
   `__compozer/manifest` if the source is missing.
3. In a clean browser context, save a test note. Open Notes and check the prompt preview.
   Verify Copy for AI in an isolated clipboard when available. Check that copying leaves
   the note pending and does not post feedback. Never use Submit or Clear on user data.
4. Run the app's own build and relevant checks. Confirm the production HTML and client
   scripts contain no injected inspector, `data-compozer-id` or Compozer development URLs.
5. Report the app, changed files, commands, local URL and any checks you could not run.
   Tell the user to select Inspect → Save note → Copy for AI and paste into their chosen chat.
