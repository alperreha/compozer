import { promises as fs } from "node:fs";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin, ResolvedConfig } from "vite";
import type { CompozerFeedback, FeedbackBatch, FeedbackStore, SourceLocation } from "./types";
import { transformReactSource } from "./transform";

const VIRTUAL_CLIENT = "virtual:rehash-compozer/client";
const RESOLVED_VIRTUAL_CLIENT = `\0${VIRTUAL_CLIENT}`;

export interface CompozerAdapterOptions {
  /** VS Code extension receiver URL, bound to localhost by default. */
  url: string;
  /** Shared bearer token. Prefer process.env.COMPOZER_ADAPTER_TOKEN. */
  token?: string;
  /** Fail the browser submission when forwarding fails. Defaults to false. */
  required?: boolean;
  timeoutMs?: number;
}

export interface CompozerViteOptions {
  /** Enables Rehash Compozer. Defaults to Vite serve mode only. */
  enabled?: boolean;
  /** Automatically mounts the overlay from index.html. */
  autoMount?: boolean;
  /** File path relative to the Vite root. */
  outputFile?: string;
  /** Project label stored with submitted feedback. */
  project?: string;
  /** Keyboard shortcut consumed by the in-page runtime. */
  shortcut?: string;
  /** Optional server-to-server bridge to a local editor/agent adapter. */
  adapter?: CompozerAdapterOptions;
  /** Files to instrument. Defaults to JSX/TSX under the Vite root. */
  include?: RegExp | RegExp[];
  exclude?: RegExp | RegExp[];
}

function matches(value: string, pattern: RegExp | RegExp[] | undefined): boolean {
  if (!pattern) return false;
  return (Array.isArray(pattern) ? pattern : [pattern]).some((matcher) => {
    matcher.lastIndex = 0;
    return matcher.test(value);
  });
}

function isTransformTarget(id: string, options: CompozerViteOptions, root: string): boolean {
  const cleanId = id.split("?", 1)[0];
  if (!/\.[jt]sx$/.test(cleanId)) return false;
  if (cleanId.includes("/node_modules/") || cleanId.includes("/.compozer/")) return false;
  if (!path.resolve(cleanId).startsWith(`${path.resolve(root)}${path.sep}`)) return false;
  if (matches(cleanId, options.exclude)) return false;
  return options.include ? matches(cleanId, options.include) : true;
}

async function readBody(request: IncomingMessage, maxBytes = 1_000_000): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > maxBytes) throw new Error("Request body is too large");
    chunks.push(buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function json(response: ServerResponse, status: number, body: unknown): void {
  response.statusCode = status;
  response.setHeader("content-type", "application/json; charset=utf-8");
  response.end(JSON.stringify(body));
}

function validFeedback(value: unknown): value is CompozerFeedback {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<CompozerFeedback>;
  return Boolean(
    typeof item.id === "string" &&
      typeof item.message === "string" &&
      item.message.trim() &&
      item.source &&
      typeof item.source.file === "string" &&
      Number.isFinite(item.source.line) &&
      Number.isFinite(item.source.column),
  );
}

async function persistFeedback(
  outputFile: string,
  project: string,
  feedbacks: CompozerFeedback[],
): Promise<FeedbackStore> {
  let existing: FeedbackStore | undefined;
  try {
    existing = JSON.parse(await fs.readFile(outputFile, "utf8")) as FeedbackStore;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }

  const byId = new Map((existing?.feedbacks ?? []).map((item) => [item.id, item]));
  for (const feedback of feedbacks) {
    byId.set(feedback.id, { ...feedback, status: "submitted" });
  }

  const store: FeedbackStore = {
    version: 1,
    project,
    updatedAt: new Date().toISOString(),
    feedbacks: [...byId.values()],
  };
  await fs.mkdir(path.dirname(outputFile), { recursive: true });
  await fs.writeFile(outputFile, `${JSON.stringify(store, null, 2)}\n`, "utf8");
  return store;
}

export async function forwardToAdapter(
  adapter: CompozerAdapterOptions,
  batch: FeedbackBatch,
): Promise<{ ok: true; status: number } | { ok: false; error: string }> {
  try {
    const response = await fetch(adapter.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(adapter.token ? { authorization: `Bearer ${adapter.token}` } : {}),
      },
      body: JSON.stringify({
        version: 1,
        sentAt: new Date().toISOString(),
        ...batch,
      }),
      signal: AbortSignal.timeout(adapter.timeoutMs ?? 3_000),
    });

    if (!response.ok) {
      return { ok: false, error: `Adapter returned HTTP ${response.status}` };
    }
    return { ok: true, status: response.status };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Adapter forwarding failed",
    };
  }
}

function safeSourcePath(root: string, source: SourceLocation): string | null {
  const candidate = path.resolve(root, source.file);
  const resolvedRoot = path.resolve(root);
  if (candidate !== resolvedRoot && !candidate.startsWith(`${resolvedRoot}${path.sep}`)) return null;
  return candidate;
}

export function compozer(options: CompozerViteOptions = {}): Plugin {
  let config: ResolvedConfig;
  let root = process.cwd();
  let enabled = true;

  return {
    name: "rehash-compozer",
    enforce: "pre",

    configResolved(resolved) {
      config = resolved;
      root = resolved.root;
      enabled = options.enabled ?? resolved.command === "serve";
    },

    resolveId(id) {
      if (enabled && id === VIRTUAL_CLIENT) return RESOLVED_VIRTUAL_CLIENT;
    },

    load(id) {
      if (enabled && id === RESOLVED_VIRTUAL_CLIENT) {
        return [
          `import { mountCompozer } from "@rehash/compozer";`,
          `mountCompozer(${JSON.stringify({
            project: options.project,
            shortcut: options.shortcut,
          })});`,
        ].join("\n");
      }
    },

    async transform(code, id) {
      if (!enabled || !isTransformTarget(id, options, root)) return null;
      return transformReactSource(code, { id, root });
    },

    transformIndexHtml() {
      if (!enabled || options.autoMount === false) return [];
      return [
        {
          tag: "script",
          attrs: { type: "module", src: `/@id/__x00__${VIRTUAL_CLIENT}` },
          injectTo: "body",
        },
      ];
    },

    configureServer(server) {
      if (!enabled) return;
      const outputFile = path.resolve(root, options.outputFile ?? ".compozer/feedback.json");
      const project = options.project ?? config?.env?.VITE_COMPOZER_PROJECT ?? path.basename(root);

      server.middlewares.use(async (request, response, next) => {
        const url = new URL(request.url ?? "/", "http://compozer.local");

        if (url.pathname === "/__compozer/feedback" && request.method === "GET") {
          try {
            const value = await fs.readFile(outputFile, "utf8");
            response.statusCode = 200;
            response.setHeader("content-type", "application/json; charset=utf-8");
            response.end(value);
          } catch (error) {
            if ((error as NodeJS.ErrnoException).code === "ENOENT") {
              return json(response, 200, {
                version: 1,
                project,
                updatedAt: new Date(0).toISOString(),
                feedbacks: [],
              });
            }
            return json(response, 500, { error: "Feedback file could not be read" });
          }
          return;
        }

        if (url.pathname === "/__compozer/feedback" && request.method === "POST") {
          try {
            const body = (await readBody(request)) as Partial<FeedbackBatch>;
            if (!Array.isArray(body.feedbacks) || !body.feedbacks.every(validFeedback)) {
              return json(response, 400, { error: "Invalid feedback payload" });
            }
            const batch = { project: body.project || project, feedbacks: body.feedbacks };
            const store = await persistFeedback(outputFile, batch.project, batch.feedbacks);
            const adapter = options.adapter
              ? await forwardToAdapter(options.adapter, batch)
              : undefined;

            if (adapter && !adapter.ok && options.adapter?.required) {
              return json(response, 502, {
                error: adapter.error,
                storedLocally: true,
                count: body.feedbacks.length,
                total: store.feedbacks.length,
              });
            }

            return json(response, 200, {
              ok: true,
              count: body.feedbacks.length,
              total: store.feedbacks.length,
              adapter,
            });
          } catch (error) {
            return json(response, 500, {
              error: error instanceof Error ? error.message : "Feedback could not be stored",
            });
          }
        }

        if (url.pathname === "/__compozer/open" && request.method === "POST") {
          try {
            const source = (await readBody(request)) as SourceLocation;
            const file = safeSourcePath(root, source);
            if (!file || !Number.isFinite(source.line) || !Number.isFinite(source.column)) {
              return json(response, 400, { error: "Invalid source location" });
            }
            try {
              await fs.access(file);
            } catch {
              return json(response, 404, { error: "Source file not found" });
            }
            const editorUrl = `vscode://file/${file}:${source.line}:${source.column}`;
            return json(response, 200, { url: editorUrl });
          } catch (error) {
            return json(response, 500, {
              error: error instanceof Error ? error.message : "Editor URL could not be created",
            });
          }
        }

        next();
      });
    },
  };
}

export { transformReactSource } from "./transform";
export type { CompozerFeedback, FeedbackBatch, FeedbackStore, SourceLocation } from "./types";
export default compozer;
