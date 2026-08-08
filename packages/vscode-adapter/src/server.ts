import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AdapterClearEnvelope, AdapterEnvelope } from "./types";

const MAX_BODY_BYTES = 1_000_000;

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  response.statusCode = status;
  response.setHeader("content-type", "application/json; charset=utf-8");
  response.end(JSON.stringify(body));
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > MAX_BODY_BYTES) throw new Error("Request body is too large");
    chunks.push(buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function isEnvelope(value: unknown): value is AdapterEnvelope {
  if (!value || typeof value !== "object") return false;
  const envelope = value as Partial<AdapterEnvelope>;
  return Boolean(
    typeof envelope.project === "string" &&
      Array.isArray(envelope.feedbacks) &&
      envelope.feedbacks.length > 0 &&
      envelope.feedbacks.every(
        (feedback) =>
          feedback &&
          typeof feedback.id === "string" &&
          typeof feedback.message === "string" &&
          typeof feedback.source?.file === "string",
      ),
  );
}

function isClearEnvelope(value: unknown): value is AdapterClearEnvelope {
  if (!value || typeof value !== "object") return false;
  const envelope = value as AdapterClearEnvelope;
  return Boolean(
    (envelope.project === undefined || typeof envelope.project === "string") &&
      (envelope.feedbackFile === undefined || typeof envelope.feedbackFile === "string"),
  );
}

export interface LocalAdapterServerOptions {
  port: number;
  token: () => Promise<string | undefined>;
  onFeedback: (envelope: AdapterEnvelope) => Promise<unknown>;
  onClear: (envelope: AdapterClearEnvelope) => Promise<unknown>;
}

export class LocalAdapterServer {
  private server: Server | undefined;

  constructor(private readonly options: LocalAdapterServerOptions) {}

  async start(): Promise<void> {
    if (this.server) return;
    const server = createServer((request, response) => {
      void this.handle(request, response);
    });

    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(this.options.port, "127.0.0.1", () => {
        server.off("error", reject);
        resolve();
      });
    });
    this.server = server;
  }

  async stop(): Promise<void> {
    const server = this.server;
    this.server = undefined;
    if (!server) return;
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }

  private async handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");

    if (request.method === "GET" && url.pathname === "/health") {
      return sendJson(response, 200, { ok: true, service: "compozer-vscode-adapter" });
    }

    if (url.pathname !== "/compozer/feedback") {
      return sendJson(response, 404, { error: "Not found" });
    }

    const token = await this.options.token();
    if (token && request.headers.authorization !== `Bearer ${token}`) {
      return sendJson(response, 401, { error: "Unauthorized" });
    }

    try {
      if (request.method === "DELETE") {
        const body = await readJson(request);
        if (!isClearEnvelope(body)) {
          return sendJson(response, 400, { error: "Invalid clear envelope" });
        }
        const result = await this.options.onClear(body);
        return sendJson(response, 200, { ok: true, result });
      }

      if (request.method !== "POST") {
        return sendJson(response, 405, { error: "Method not allowed" });
      }

      const body = await readJson(request);
      if (!isEnvelope(body)) return sendJson(response, 400, { error: "Invalid feedback envelope" });
      const result = await this.options.onFeedback(body);
      return sendJson(response, 202, { ok: true, accepted: body.feedbacks.length, result });
    } catch (error) {
      return sendJson(response, 500, {
        error: error instanceof Error ? error.message : "Feedback could not be accepted",
      });
    }
  }
}
