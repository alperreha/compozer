import { promises as fs } from "node:fs";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
import type {
  CompozerFeedback,
  CompozerFramework,
  FeedbackBatch,
  FeedbackStore,
  SourceLocation,
  SourceManifestEntry,
} from "./types";
import { jsxAdapter, transformWithAdapter, type CompilerAdapter } from "./transform";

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
  /** Action requested from the editor adapter after persistence. Defaults to generate. */
  action?: "generate" | "queue";
}

export interface CompozerViteOptions {
  /** Enables Compozer. Defaults to Vite serve mode only. */
  enabled?: boolean;
  /** Automatically mounts the overlay from index.html. */
  autoMount?: boolean;
  styleEditor?: boolean;
  /** File path relative to the Vite root. */
  outputFile?: string;
  /** Project label stored with submitted feedback. */
  project?: string;
  /** Keyboard shortcut consumed by the in-page runtime. */
  shortcut?: string;
  /** JSX owner recorded in the source manifest. Auto-detected from Vite plugins by default. */
  framework?: "auto" | CompozerFramework;
  /** Record component calls in the React JSX transform. Defaults to true in development. */
  reactCallSites?: boolean;
  /** First matching adapter wins. The built-in JSX adapter runs last. */
  compilerAdapters?: readonly CompilerAdapter[];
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
  if (!path.isAbsolute(cleanId) || id.includes("\0")) return false;
  if (/[?&](raw|url|worker|sharedworker)(?:[=&]|$)/.test(id)) return false;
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

async function clearFeedback(outputFile: string, project: string): Promise<FeedbackStore> {
  const store: FeedbackStore = {
    version: 1,
    project,
    updatedAt: new Date().toISOString(),
    feedbacks: [],
  };
  await fs.mkdir(path.dirname(outputFile), { recursive: true });
  await fs.writeFile(outputFile, `${JSON.stringify(store, null, 2)}\n`, "utf8");
  return store;
}

export interface AdapterForwardMetadata {
  feedbackFile: string;
}

export type AdapterForwardResult =
  | { ok: true; status: number; generated?: boolean; result?: unknown }
  | { ok: false; error: string };

export async function forwardToAdapter(
  adapter: CompozerAdapterOptions,
  batch: FeedbackBatch,
  metadata: AdapterForwardMetadata = { feedbackFile: ".compozer/feedback.json" },
): Promise<AdapterForwardResult> {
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
        action: adapter.action ?? "generate",
        feedbackFile: metadata.feedbackFile,
        ...batch,
      }),
      signal: AbortSignal.timeout(adapter.timeoutMs ?? 3_000),
    });

    if (!response.ok) {
      return { ok: false, error: `Adapter returned HTTP ${response.status}` };
    }
    const result = await response.json().catch(() => undefined);
    const generated = Boolean(
      result &&
        typeof result === "object" &&
        (result as { result?: { generated?: boolean } }).result?.generated,
    );
    return { ok: true, status: response.status, generated, result };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Adapter forwarding failed",
    };
  }
}

export async function clearAdapter(
  adapter: CompozerAdapterOptions,
  project: string,
  metadata: AdapterForwardMetadata,
): Promise<AdapterForwardResult> {
  try {
    const response = await fetch(adapter.url, {
      method: "DELETE",
      headers: {
        "content-type": "application/json",
        ...(adapter.token ? { authorization: `Bearer ${adapter.token}` } : {}),
      },
      body: JSON.stringify({ version: 1, project, feedbackFile: metadata.feedbackFile }),
      signal: AbortSignal.timeout(adapter.timeoutMs ?? 3_000),
    });
    if (!response.ok) return { ok: false, error: `Adapter returned HTTP ${response.status}` };
    const result = await response.json().catch(() => undefined);
    return { ok: true, status: response.status, result };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Adapter clear failed",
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
  let root = process.cwd();
  let base = "/";
  let project = "";
  let enabled = true;
  let framework: CompozerFramework = "jsx";
  const adapters = [...(options.compilerAdapters ?? []), jsxAdapter];
  const modules = new Map<string, SourceManifestEntry[]>();

  return {
    name: "rehash-compozer",
    enforce: "pre",

    configResolved(resolved) {
      root = resolved.root;
      base = resolved.base || "/";
      project = options.project ?? resolved.env?.VITE_COMPOZER_PROJECT ?? path.basename(root);
      enabled = options.enabled ?? resolved.command === "serve";
      if (options.framework && options.framework !== "auto") {
        framework = options.framework;
      } else {
        const pluginNames = resolved.plugins.map((plugin) => plugin.name.toLowerCase());
        framework = pluginNames.some((name) => name.includes("solid"))
          ? "solid"
          : pluginNames.some((name) => name.includes("react"))
            ? "react"
            : "jsx";
      }
    },

    resolveId(id) {
      if (enabled && id === VIRTUAL_CLIENT) return RESOLVED_VIRTUAL_CLIENT;
    },

    load(id) {
      if (enabled && id === RESOLVED_VIRTUAL_CLIENT) {
        return [
          `import { mountCompozer } from "@alperreha/compozer/standalone";`,
          `const unmount = mountCompozer(${JSON.stringify({
            project,
            shortcut: options.shortcut,
            styleEditor: options.styleEditor,
            endpoint: `${base}__compozer/feedback`,
            openEndpoint: `${base}__compozer/open`,
            manifestEndpoint: `${base}__compozer/manifest`,
          })});`,
          'if (import.meta.hot) {',
          '  import.meta.hot.dispose(unmount);',
          '  import.meta.hot.on("vite:afterUpdate", () => window.dispatchEvent(new Event("compozer:refresh")));',
          '}',
        ].join("\n");
      }
    },

    async transform(code, id) {
      if (!enabled || !isTransformTarget(id, options, root)) return null;
      const file = id.split("?", 1)[0];
      const adapter = adapters.find((candidate) => candidate.supports(file));
      if (!adapter) return null;
      const result = await transformWithAdapter(adapter, code, {
        id: file, root, framework, reactCallSites: options.reactCallSites,
      });
      if (!result) {
        modules.delete(file);
        return null;
      }
      modules.set(file, result.manifest);
      return { code: result.code, map: result.map };
    },

    watchChange(id, change) {
      if (change.event === "delete") modules.delete(id.split("?", 1)[0]);
    },

    transformIndexHtml() {
      if (!enabled || options.autoMount === false) return [];
      return [
        {
          tag: "script",
          attrs: { type: "module", src: `${base}@id/__x00__${VIRTUAL_CLIENT}` },
          injectTo: "body",
        },
      ];
    },

    configureServer(server) {
      if (!enabled) return;
      const outputFile = path.resolve(root, options.outputFile ?? ".compozer/feedback.json");
      const feedbackFile = path.relative(root, outputFile).split(path.sep).join("/");

      server.middlewares.use(async (request, response, next) => {
        const url = new URL(request.url ?? "/", "http://compozer.local");
        // This middleware runs before Vite strips the configured base path.
        if (base !== "/" && url.pathname.startsWith(base)) {
          url.pathname = "/" + url.pathname.slice(base.length);
        }

        if (url.pathname === "/__compozer/manifest" && request.method === "GET") {
          const entries: Record<string, SourceManifestEntry> = {};
          for (const sources of modules.values()) {
            for (const entry of sources) entries[entry.id] = entry;
          }
          return json(response, 200, { version: 1, entries });
        }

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
              ? await forwardToAdapter(options.adapter, batch, { feedbackFile })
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

        if (url.pathname === "/__compozer/feedback" && request.method === "DELETE") {
          try {
            const store = await clearFeedback(outputFile, project);
            const adapter = options.adapter
              ? await clearAdapter(options.adapter, project, { feedbackFile })
              : undefined;

            return json(response, 200, {
              ok: true,
              total: store.feedbacks.length,
              adapter,
            });
          } catch (error) {
            return json(response, 500, {
              error: error instanceof Error ? error.message : "Feedback could not be cleared",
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

export { transformJsxSource, transformReactSource } from "./transform";
export type { CompilerAdapter, TransformContext, TransformSourceOptions, TransformSourceResult } from "./transform";
export type {
  CompozerFeedback,
  CompozerFramework,
  FeedbackBatch,
  FeedbackStore,
  SourceLocation,
  SourceManifest,
  SourceManifestEntry,
} from "./types";
export default compozer;
