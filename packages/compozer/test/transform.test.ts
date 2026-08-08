import { describe, expect, it } from "vitest";
import { transformReactSource } from "../src/transform";

describe("transformReactSource", () => {
  it("injects source metadata into intrinsic JSX elements", async () => {
    const source = `
export function TwitterCard() {
  return <article><button>Like</button></article>
}`;
    const result = await transformReactSource(source, {
      id: "/workspace/src/TwitterCard.tsx",
      root: "/workspace",
    });

    expect(result?.code).toContain('data-compozer-file="src/TwitterCard.tsx"');
    expect(result?.code).toContain('data-compozer-component="TwitterCard"');
    expect(result?.code).toContain('data-compozer-line="3"');
  });

  it("does not attach DOM metadata to custom component props", async () => {
    const source = `const App = () => <><TwitterCard /><main /></>`;
    const result = await transformReactSource(source, {
      id: "/workspace/src/App.jsx",
      root: "/workspace",
    });

    expect(result?.code?.match(/data-compozer-file/g)).toHaveLength(1);
  });

  it("preserves TypeScript syntax for the following Vite transform", async () => {
    const source = `const Button = ({ label }: { label: string }) => <button>{label}</button>`;
    const result = await transformReactSource(source, {
      id: "/workspace/src/Button.tsx",
      root: "/workspace",
    });

    expect(result?.code).toContain("label: string");
    expect(result?.code).toContain('data-compozer-component="Button"');
  });
});
