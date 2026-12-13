# @alperreha/compozer

## 0.2.0

### Minor Changes

- 76a52f4: Choose a shared component's definition or an individual call site for each note.
  Pass `resolveSourceChain` to the browser mount or React wrapper to provide owner locations.
  Set `defaultSource: "nearest-caller"` to prefer the first caller. Without a resolver,
  inspection continues to use the native definition.
- 76a52f4: Use the selected source in editor navigation, saved notes, prompt previews and
  Copy for AI. Call-site prompts ask agents to keep other instances unchanged.

### Patch Changes

- 19b4b29: Hide Submit in the toolbar. The feedback API and editor integrations remain available.
- f716fa0: Update the package homepage and [documentation](https://compozer.yazgan.xyz/docs/) links.

## 0.1.0

- 57b0a43: Add the native DOM inspector, standalone and React integrations, compiler adapters,
  Copy for AI, a local note picker, manual clipboard fallback and agent setup instructions.
- 00f4acd: Publish under the `@alperreha` scope and use it in Vite client imports.
