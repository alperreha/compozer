import { afterEach, describe, expect, it, vi } from "vitest";
import { forwardToAdapter } from "../src/vite";
import type { FeedbackBatch } from "../src/types";

const batch: FeedbackBatch = {
  project: "test-project",
  feedbacks: [
    {
      id: "feedback-1",
      message: "Like button does not work",
      source: { file: "src/Card.tsx", line: 12, column: 5, component: "Card" },
      element: { tag: "button", text: "Like", selector: ".card > button" },
      page: { url: "http://localhost:5173", title: "Test" },
      createdAt: "2026-08-08T00:00:00.000Z",
      status: "pending",
    },
  ],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("forwardToAdapter", () => {
  it("forwards a versioned batch with bearer authentication", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 202 });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      forwardToAdapter(
        { url: "http://127.0.0.1:47321/compozer/feedback", token: "secret" },
        batch,
      ),
    ).resolves.toEqual({ ok: true, status: 202 });

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, request] = fetchMock.mock.calls[0];
    expect(url).toBe("http://127.0.0.1:47321/compozer/feedback");
    expect(request.headers.authorization).toBe("Bearer secret");
    expect(JSON.parse(request.body)).toMatchObject({
      version: 1,
      project: "test-project",
      feedbacks: [{ id: "feedback-1" }],
    });
  });

  it("returns a structured error when the adapter is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("connection refused")));

    await expect(
      forwardToAdapter({ url: "http://127.0.0.1:47321/compozer/feedback" }, batch),
    ).resolves.toEqual({ ok: false, error: "connection refused" });
  });
});
