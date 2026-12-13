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
