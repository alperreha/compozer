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

`framework` is `react`, `solid`, or `jsx` in the initial compiler. Consumers must ignore unknown
fields so the protocol can grow without breaking version 1 readers.

## Compiler API

React and Solid JSX adapters share the pre-transform:

```ts
import { transformJsxSource } from "@rehash/compozer/compiler";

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
