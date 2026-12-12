import { describe, expect, it, vi } from "vitest";
import { compozer, type CompilerAdapter } from "../src/vite";
import { transformWithAdapter, transformJsxSource } from "../src/transform";

const adapter: CompilerAdapter = {
  name: "demo",
  supports: (id) => id.endsWith(".demo"),
  transform(code, { registerSource }) {
    if (!code) return null;
    const id = registerSource({
      line: code.length,
      column: 1,
      component: "Card",
      framework: "demo",
    });
    return { code: `<div data-compozer-id="${id}"></div>`, map: null };
  },
};

function setup(command = "serve") {
  const fallback = vi.fn(() => false);
  const plugin = compozer({
    compilerAdapters: [adapter, { ...adapter, supports: fallback }],
    exclude: /ignored/,
  }) as any;
  plugin.configResolved({ root: "/app", command, plugins: [] });
  let handler: any;
  plugin.configureServer({
    middlewares: {
      use(fn: any) {
        handler = fn;
      },
    },
  });
  async function entries() {
    const end = vi.fn();
    await handler({ method: "GET", url: "/__compozer/manifest" }, { end, setHeader() {} }, vi.fn());
    return Object.values(JSON.parse(end.mock.calls[0][0]).entries);
  }
  return { plugin, fallback, entries };
}

describe("compiler adapter integration", () => {
  it("uses the first matching adapter and replaces only the changed module", async () => {
    const { plugin, fallback, entries } = setup();
    const file = "/app/Card.demo";
    const first = await plugin.transform("a", file + "?t=123");
    expect(fallback).not.toHaveBeenCalled();
    expect(await entries()).toEqual([
      expect.objectContaining({ file: "Card.demo", line: 1, framework: "demo" }),
    ]);
    await plugin.transform("const View = () => <main />", "/app/View.jsx");
    const next = await plugin.transform("ab", file);
    expect(first.code).not.toBe(next.code);
    expect(await entries()).toHaveLength(2);
    plugin.watchChange(file, { event: "delete" });
    expect(await entries()).toEqual([expect.objectContaining({ file: "View.jsx" })]);
    await plugin.transform("ab", "/app/Renamed.demo");
    await plugin.transform("", "/app/Renamed.demo");
    expect(await entries()).toHaveLength(1);
  });

  it("filters excluded paths and disables the client and transform in production", async () => {
    const { plugin } = setup();
    for (const id of [
      "/app/x.demo?raw",
      "/app/ignored.demo",
      "/other/x.demo",
      "/app/node_modules/x.demo",
      "\\0virtual.demo",
    ]) {
      expect(await plugin.transform("a", id)).toBeNull();
    }
    const build = setup("build").plugin;
    expect(await build.transform("a", "/app/Card.demo")).toBeNull();
    expect(build.transformIndexHtml()).toEqual([]);
  });

  it("preserves the original JSX source ID and validates one-based coordinates", async () => {
    const options = { root: "/app", id: "/app/src/Cart.tsx" };
    const jsx = await transformJsxSource("\n\n    <button />", options);
    expect(jsx?.manifest[0].id).toBe("644052a9c450");
    const invalid = {
      ...adapter,
      transform: (_: string, context: Parameters<CompilerAdapter["transform"]>[1]) => {
        context.registerSource({ component: "Card", line: 0, column: 1 });
        return null;
      },
    };
    await expect(transformWithAdapter(invalid, "", options)).rejects.toThrow(
      "invalid source position",
    );
  });
});
