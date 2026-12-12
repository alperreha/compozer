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
