import { describe, expect, it, vi } from "vitest";
import { compozer } from "../src/vite";

describe("compozer Vite manifest protocol", () => {
  it("auto-detects Solid, instruments JSX, and serves a versioned private manifest", async () => {
    const plugin = compozer() as any;
    plugin.configResolved({
      root: "/workspace",
      command: "serve",
      env: {},
      plugins: [{ name: "rehash-compozer" }, { name: "vite-plugin-solid" }],
    });

    const transformed = await plugin.transform(
      "export const Card = () => <article><button>Like</button></article>",
      "/workspace/src/Card.tsx",
    );

    expect(transformed.code.match(/data-compozer-id/g)).toHaveLength(2);
    expect(transformed.code).not.toContain("src/Card.tsx");

    let middleware: any;
    plugin.configureServer({
      middlewares: {
        use(handler: any) {
          middleware = handler;
        },
      },
    });

    const response = {
      statusCode: 0,
      headers: {} as Record<string, string>,
      body: "",
      setHeader(name: string, value: string) {
        this.headers[name] = value;
      },
      end(value: string) {
        this.body = value;
      },
    };
    const next = vi.fn();

    await middleware({ method: "GET", url: "/__compozer/manifest" }, response, next);

    const payload = JSON.parse(response.body);
    expect(response.statusCode).toBe(200);
    expect(payload.version).toBe(1);
    expect(Object.values(payload.entries)).toHaveLength(2);
    expect(Object.values(payload.entries)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          file: "src/Card.tsx",
          component: "Card",
          framework: "solid",
        }),
      ]),
    );
    expect(next).not.toHaveBeenCalled();
  });
});

it("serves the client and manifest below an existing Vite base", async () => {
  const plugin = compozer() as any;
  plugin.configResolved({ root: "/app", base: "/shop/", command: "serve", plugins: [] });
  expect(plugin.transformIndexHtml()[0].attrs.src).toMatch(/^\/shop\/@id\//);
  const code = plugin.load(plugin.resolveId("virtual:rehash-compozer/client"));
  expect(code).toContain("@alperreha/compozer/standalone");
  for (const route of ["manifest", "feedback", "open"])
    expect(code).toContain("/shop/__compozer/" + route);
  let handle: any;
  plugin.configureServer({
    middlewares: {
      use(fn: any) {
        handle = fn;
      },
    },
  });
  const end = vi.fn();
  await handle(
    { url: "/shop/__compozer/manifest", method: "GET" },
    { setHeader() {}, end },
    vi.fn(),
  );
  expect(JSON.parse(end.mock.calls[0][0])).toEqual({ version: 1, entries: {} });
});
