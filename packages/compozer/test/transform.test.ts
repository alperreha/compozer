import { transformAsync } from "@babel/core";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { transformJsxSource } from "../src/transform";

const require = createRequire(import.meta.url);
const solidPreset = require("babel-preset-solid");

describe("transformJsxSource", () => {
  it("injects one stable ID per intrinsic JSX element and builds a private manifest", async () => {
    const source = `
export function TwitterCard() {
  return <article><button>Like</button></article>
}`;
    const first = await transformJsxSource(source, {
      id: "/workspace/src/TwitterCard.tsx",
      root: "/workspace",
      framework: "react",
    });
    const second = await transformJsxSource(source, {
      id: "/workspace/src/TwitterCard.tsx",
      root: "/workspace",
      framework: "react",
    });

    expect(first?.code.match(/data-compozer-id/g)).toHaveLength(2);
    expect(first?.code).not.toContain("data-compozer-file");
    expect(first?.manifest).toHaveLength(2);
    expect(first?.manifest[0]).toMatchObject({
      file: "src/TwitterCard.tsx",
      line: 3,
      component: "TwitterCard",
      framework: "react",
    });
    expect(first?.manifest.map((entry) => entry.id)).toEqual(
      second?.manifest.map((entry) => entry.id),
    );
  });

  it("does not attach DOM metadata to custom component props", async () => {
    const source = `const App = () => <><TwitterCard /><main /></>`;
    const result = await transformJsxSource(source, {
      id: "/workspace/src/App.jsx",
      root: "/workspace",
      framework: "react",
    });

    expect(result?.code.match(/data-compozer-id/g)).toHaveLength(1);
    expect(result?.manifest).toHaveLength(1);
  });

  it("preserves TypeScript syntax for the following Vite framework transform", async () => {
    const source = `const Button = ({ label }: { label: string }) => <button>{label}</button>`;
    const result = await transformJsxSource(source, {
      id: "/workspace/src/Button.tsx",
      root: "/workspace",
      framework: "react",
    });

    expect(result?.code).toContain("label: string");
    expect(result?.manifest[0]?.component).toBe("Button");
  });

  it("feeds instrumented JSX into the Solid compiler", async () => {
    const source = `
import { createSignal, Show } from "solid-js";
export function Counter() {
  const [count] = createSignal(0);
  return <section class="counter"><Show when={count() > 0}><strong>{count()}</strong></Show></section>;
}`;
    const result = await transformJsxSource(source, {
      id: "/workspace/src/Counter.tsx",
      root: "/workspace",
      framework: "solid",
    });
    const compiled = await transformAsync(result?.code ?? "", {
      filename: "Counter.tsx",
      configFile: false,
      babelrc: false,
      presets: [[solidPreset, { generate: "dom", hydratable: false }]],
      parserOpts: { plugins: ["typescript", "jsx"] },
    });

    expect(result?.manifest).toHaveLength(2);
    expect(result?.manifest.every((entry) => entry.framework === "solid")).toBe(true);
    expect(compiled?.code).toContain("data-compozer-id");
  });
});
