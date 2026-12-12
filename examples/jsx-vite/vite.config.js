import { defineConfig } from "vite";
import { compozer } from "@rehash/compozer/vite";

export default defineConfig({
  server: { port: 5175, strictPort: true },
  esbuild: { jsxFactory: "dom" },
  plugins: [compozer({ framework: "jsx", autoMount: false })],
});
