import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { compozer } from "@alperreha/compozer/vite";

export default defineConfig({
  server: { port: 5173, strictPort: true },
  plugins: [
    // Compozer must see the original JSX before React's transform.
    compozer({
      project: "react-vite-example",
      outputFile: ".compozer/feedback.json",
      autoMount: false, // The browser entry supplies the per-instance source resolver.
      // Start the VS Code extension; Submit then opens a new Copilot Chat agent conversation.
      adapter: { url: "http://127.0.0.1:47321/compozer/feedback" },
    }),
    react(),
  ],
});
