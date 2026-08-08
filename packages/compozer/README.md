# Compozer

Component-aware visual feedback for React applications running on Vite.

```ts
// vite.config.ts
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { compozer } from "compozer/vite";

export default defineConfig({
  plugins: [
    compozer({ project: "my-app" }),
    react(),
  ],
});
```

The plugin instruments intrinsic JSX elements with their source file, line, column, and nearest
React component. It automatically mounts a feedback overlay in Vite's development server. Drafts
are saved to `localStorage`; **Submit** persists them to `.compozer/feedback.json` through a local
Vite middleware endpoint.

Compozer is development-only by default. Do not expose the feedback and editor endpoints on an
untrusted network without authentication.
