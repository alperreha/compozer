# Rehash Compozer

Source-aware visual feedback for React applications running on Vite.

```bash
pnpm add -D @rehash/compozer
```

```ts
// vite.config.ts
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { compozer } from "@rehash/compozer/vite";

export default defineConfig({
  plugins: [
    compozer({ project: "my-app" }),
    react(),
  ],
});
```

The plugin instruments intrinsic JSX elements with their source file, line, column, and nearest
React component. During Vite development it prepends a `<rehash-compozer>` host to `<body>`, creates
an open Shadow Root, and mounts the feedback UI inside it. The bundled Tailwind CSS 4 and shadcn/ui
styles cannot reset or override the host application's UI.

Press `Command + Shift + C` on macOS or `Ctrl + Shift + C` on Windows/Linux. Drafts are stored in
`localStorage`; **Submit** persists them to `.compozer/feedback.json` through Vite middleware.

Requires React and React DOM 18 or newer. Rehash Compozer is development-only by default. Do not
expose its feedback or editor endpoints on an untrusted network without authentication.

[Documentation](https://alperreha.github.io/compozer/) ·
[GitHub](https://github.com/alperreha/compozer)
