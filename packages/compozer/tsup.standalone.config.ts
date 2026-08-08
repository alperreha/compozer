import { defineConfig } from "tsup";

export default defineConfig({
  entry: {
    standalone: "src/standalone.ts",
  },
  format: ["esm", "iife"],
  globalName: "RehashCompozer",
  outExtension({ format }) {
    return { js: format === "iife" ? ".global.js" : ".js" };
  },
  platform: "browser",
  target: "es2020",
  dts: true,
  splitting: false,
  minify: true,
  sourcemap: true,
  clean: false,
  noExternal: [/.*/],
  define: {
    "process.env.NODE_ENV": '"production"',
  },
});
