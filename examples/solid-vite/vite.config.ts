import { defineConfig } from "vite";
import solid from "vite-plugin-solid";
import { compozer } from "@alperreha/compozer/vite";

export default defineConfig({
  server: { port: 5174, strictPort: true },
  plugins: [compozer({ project: "solid-vite-example" }), solid()],
});
