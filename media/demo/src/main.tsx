import React from "react";
import { createRoot } from "react-dom/client";
import { TweetCard } from "./TweetCard";

const el = (id: string) => document.getElementById(id)!;
createRoot(el("root")).render(<TweetCard />);
el("address").textContent = location.host.replace("127.0.0.1", "localhost");

// The editor receives the full Markdown. Only the final preview condenses it.
const prompt = el("prompt") as HTMLTextAreaElement;
prompt.addEventListener("input", () => {
  const content = prompt.value;
  const field = (name: string) => content.split("- " + name + ": ")[1]?.split("\n")[0];
  const source = field("Source");
  const change = content.split("Requested change\n\n> ")[1];
  if (!source || !change) return;
  el("file").textContent = source;
  el("target").textContent = field("Element") + "  “" + JSON.parse(field("Visible text")) + "”";
  el("request").textContent = change.trim();
  document.body.classList.add("pasted");
});
