import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  webServer: ["react", "solid", "jsx"].map((framework, i) => ({
    command: `pnpm --dir examples/${framework}-vite exec vite --port ${5300 + i} --strictPort`,
    url: `http://localhost:${5300 + i}`,
  })),
});
