# Compozer examples

Run the following commands from the repository root.

```sh
pnpm install
pnpm build
pnpm dev:examples
```

Open **Documentation ↗** on any demo page to see the [local guide](http://localhost:3000/docs/).

To launch a single app, replace the last command with one from the table. Each app uses a
dedicated port and browser storage. Stop any process already using that port before starting it.

| Example | Command | Address | What to select |
| --- | --- | --- | --- |
| [React](./react-vite/) | `pnpm dev:react` | [localhost:5173](http://localhost:5173/) | The Like button in `src/TwitterCard.tsx` |
| [Solid](./solid-vite/) | `pnpm dev:solid` | [localhost:5174](http://localhost:5174/) | The result after voting in `Poll` in `src/main.tsx` |
| [Generic JSX](./jsx-vite/) | `pnpm dev:jsx` | [localhost:5175](http://localhost:5175/) | Increment in `Counter` in `src/main.jsx` |

## Manual checks

1. Try the interaction with inspection off. In Solid, vote before selecting the result.
2. Click **Inspect** and hover over the target. Check its label against the source file.
3. Click the target. Check the file, line and column. In the JSX app the count should stay unchanged.
4. Choose **Cancel** to resume inspection or enter feedback and choose **Save note**.
5. Choose **Notes** to preview a selection. Click **Copy for AI** and paste the prompt into a chat.
6. Confirm that **Submit** stays hidden and copying leaves the note available in **Notes**.

React and Solid use automatic injection. Generic JSX mounts the inspector manually in
development with `autoMount: false`. All three use the same standalone runtime.

### React call sites

Select **Direct** and **Via Section** in turn. Both are rendered by the same native div.
For the second instance, type a draft and change **Note source** from TBPFlex to Section
and then CallSites. The highlight and draft should stay in place. Save and compare both
notes in the prompt preview. The [fixture](./react-vite/src/CallSites.tsx) uses ordinary
React components. Playwright checks automatically discovered callers against the JSX,
including the outer call in `App.tsx`. See the [Rspack guide](./react18-rspack/) for an
existing React 18 development integration.

Use `pnpm build:examples` to build the package and all examples. After installing Chromium with
`pnpm exec playwright install chromium`, run `pnpm test:browser` to check selection and feedback
on separate ports. The tests intercept feedback and editor requests.

### Experimental spacing editor

On the `codex/live-css-editor` branch, React enables `compozer({ styleEditor: true })`.
The option defaults to off. For a manual mount, pass it to `mountCompozer` or
`CompozerOverlay` instead. Keep the compiler enabled.

1. Inspect **Via Section**. Enter an optional comment in **Feedback** and select
   **CallSites** in **Note source** to limit the edit to this usage.
2. Switch to **Editor**. The opening tag shows a subset of attributes. Adjust margin
   or padding in pixels with the inputs, plus/minus buttons or arrow keys. Shift +
   arrow steps by ten. Crossed-out values show the original computed spacing.
3. **Reset** reverts the preview. **Cancel** or Escape discards the draft too.
   **Save changes** approves the diff, restores the page and stores a local note.
   The preview does not edit project files.
4. Open **Notes**, select the saved note and use **Download JSON** or **Copy for AI**.
   The download includes only selected notes with style changes. Review selectors,
   visible text and routes before sharing.

The editor captures browser-resolved values when it opens. Check responsive rules,
design tokens and relative units in the source before implementing the requested spacing.

### Select multiple elements

Click **Inspect** in any example. Hold **Shift** and click **Direct** and **Via Section**
in the React example. Each instance gets its own number and source picker. Shift-click
again or use **×** to remove a target. You can also start with a normal selection and
extend it with Shift. Save or reset any live style changes first.

Hold **Shift** and drag a rectangle across part of both elements. The counter previews
the combined selection. Releasing adds the intersecting elements, preferring inner
matches over their containers. Shift-click a container to include it explicitly.
The rectangle uses viewport bounding boxes for instrumented elements in the document.
It does not capture a screenshot or crop the contents of an element.

Choose the desired sources, enter one comment and choose **Save note**. Review the
group in **Notes**, then use **Copy for AI** or **Download JSON**. The first target
uses the existing note fields and the remaining instances are in `additionalTargets`.
Escape cancels the selection. The spacing editor is available for single clicks only.
