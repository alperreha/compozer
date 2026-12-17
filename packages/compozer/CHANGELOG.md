# @alperreha/compozer

## 0.5.0

- Shift-click individual elements or Shift-drag across an area to leave a shared note.
  Choose each instance's source independently and copy the group into an AI prompt.
- Enable the experimental spacing editor with `styleEditor: true`. Preview margin and
  padding on a single element, then save the approved changes without editing files.
- Download selected groups and spacing changes as JSON from **Notes**.
- Resize the feedback panel with its bottom-right handle or the arrow keys. Double-click
  the handle to restore its default size.

## 0.4.0

- Move the toolbar with the drag handle or focus the handle and use the arrow keys.
  The toolbar starts in the bottom-right corner and stays within the viewport.
- Open **Settings** to choose **Dark** or **Light** for the inspector. Reloading
  the page restores the default position and dark theme.

## 0.3.0

### Minor Changes

- Discover component call sites automatically in supported React 18 and 19 development
  builds. The Vite plugin, React wrapper and standalone inspector use the original JSX
  coordinates from the compiler. Choose a caller in **Note source** to scope **Copy for AI**
  to that usage.
- Existing `resolveSourceChain` callbacks take precedence. Set `reactCallSites: false`
  on the compiler or Vite plugin to disable React call instrumentation.
- For custom bundlers, upgrade compiler and runtime together, retain all v1 entries and
  resolve the generated `@alperreha/compozer/react-owners` import in development.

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
