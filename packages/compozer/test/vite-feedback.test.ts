import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { compozer } from "../src/vite";

const temporaryRoots: string[] = [];

afterEach(async () => {
  await Promise.all(temporaryRoots.splice(0).map((root) => fs.rm(root, { recursive: true })));
});

describe("compozer Vite feedback lifecycle", () => {
  it("clears the durable feedback store through the dev-server handler", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "compozer-feedback-"));
    temporaryRoots.push(root);
    const outputFile = path.join(root, ".compozer", "feedback.json");
    await fs.mkdir(path.dirname(outputFile), { recursive: true });
    await fs.writeFile(
      outputFile,
      JSON.stringify({ version: 1, project: "test", updatedAt: "old", feedbacks: [{ id: "1" }] }),
    );

    const plugin = compozer({ project: "test" }) as any;
    plugin.configResolved({
      root,
      command: "serve",
      env: {},
      plugins: [{ name: "rehash-compozer" }, { name: "vite:react" }],
    });

    let middleware: any;
    plugin.configureServer({ middlewares: { use: (handler: any) => (middleware = handler) } });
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

    await middleware({ method: "DELETE", url: "/__compozer/feedback" }, response, () => {});

    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.body)).toMatchObject({ ok: true, total: 0 });
    expect(JSON.parse(await fs.readFile(outputFile, "utf8"))).toMatchObject({
      version: 1,
      project: "test",
      feedbacks: [],
    });
  });
});
