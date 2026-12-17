# Compozer ID Manifest Protocol

Version 1 separates browser-safe element identity from development-only source metadata.

## DOM contract

A compiler adapter adds one stable opaque ID to every instrumented DOM-producing element:

```html
<button data-compozer-id="7a8b94d31e2f">Like</button>
```

IDs must be stable for the same project-relative file, line, and column. Source paths must not be
embedded in DOM attributes.

## Manifest contract

The development server exposes `GET /__compozer/manifest` as JSON:

```json
{
  "version": 1,
  "entries": {
    "7a8b94d31e2f": {
      "id": "7a8b94d31e2f",
      "file": "src/TwitterCard.tsx",
      "line": 22,
      "column": 11,
      "component": "TwitterCard",
      "framework": "react"
    }
  }
}
```

The built-in compiler records `react`, `solid`, or `jsx`. Custom adapters can supply their own framework names. Consumers must ignore unknown
fields so the protocol can grow without breaking version 1 readers.

## Per-instance call sites

Multiple rendered instances can share a native ID. Since 0.3.0 the React transform also
registers JSX component calls inside functions in the v1 manifest. Keep entries for
modules that only call other components. Only native element IDs appear in the DOM.

The development compiler wraps component JSX with a helper from
`@alperreha/compozer/react-owners`. It associates the original props object with an
opaque call ID in a weak map and returns the same React element. It adds no component
props or wrapper nodes. On selection, the inspector follows React DOM development owner
links and looks up each recorded ID in the manifest. This avoids using generated line
numbers. Missing links or unknown IDs can shorten the available chain. To skip call
tracking, set `reactCallSites: false` in Vite or the compiler.

An optional browser callback in `CompozerOverlayOptions` takes precedence over automatic
discovery. This also lets other frameworks provide their own ownership chain.

```ts
resolveSourceChain?: (
  element: Element,
  source: SourceLocation,
) => SourceLocation[] | Promise<SourceLocation[]>;
defaultSource?: "definition" | "nearest-caller";
```

Return the nearest call site first and proceed outward through component owners. A wrapper can
have no DOM node. Each location names the component containing the call and uses the same project
root as the manifest. Supply one-based original coordinates. The framework defaults to the
definition's framework. The inspector skips invalid paths, invalid positions and repeated
file/line/column tuples. It keeps distinct columns on a single line.

The inspector prepends the native definition and selects it unless the integration prefers
the nearest caller. An empty or failed lookup keeps native inspection available. Call sites
belong to the selected element and never replace a manifest entry.

`feedback.source` is the chosen edit target. With multiple options, `feedback.sourceKind` is
`"definition"` or `"call-site"`. Older notes and definition-only flows can omit this field.
The original element and page remain the snapshot context. The clipboard includes only the
route from the page URL. The complete ownership chain stays out of storage and the prompt.

## Group feedback and approved styles

In 0.5.0, a group uses one note ID, message and page. The first target keeps the original
`source`, `sourceKind` and `element` fields. The optional `additionalTargets` array holds
the same fields for each remaining element. Never deduplicate instances by source ID.
A single-element note may include `styleChanges`, keyed by CSS property name, with
`before` and `after` strings such as `8px` and `12px`. The Notes JSON download exports
selected groups and style changes with a route in place of the full page URL.

## Compiler API

React and Solid JSX adapters share the pre-transform:

```ts
import { transformJsxSource } from "@alperreha/compozer/compiler";

const result = await transformJsxSource(code, {
  id: absoluteFilePath,
  root: projectRoot,
  framework: "solid",
});
```

The returned `code` retains JSX for the host framework's compiler. `manifest` contains entries
created for that module. The Vite plugin owns the cross-module registry and HTTP endpoint.

This is a development protocol. A remote or publicly reachable implementation must authenticate
manifest, editor, and feedback endpoints because source paths are sensitive metadata.

## Custom adapters

Pass an array of `CompilerAdapter` objects to `compozer({ compilerAdapters: [...] })`.
Import the type and `SOURCE_ATTRIBUTES` from `@alperreha/compozer/compiler`.
The Vite plugin checks `supports(id)` against an absolute file path without a query string.
The first matching adapter handles the module. The built-in `jsxAdapter` comes last.

Inside `transform(code, context)`, parse the original template and call
`context.registerSource({ line, column, component, framework })` for each native tag.
Both coordinates start at one. Write the returned ID to `SOURCE_ATTRIBUTES.id` and return
`{ code, map }`. Use `context.file` for the project-relative path. Returning `null` skips the
module and removes its old manifest records. A failed transformation should throw.

The compiler API also exports `transformWithAdapter(adapter, code, options)` for other build tools.
The separate Vite option `adapter` configures the editor receiver.
