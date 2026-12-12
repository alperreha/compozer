// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { mountCompozer } from "../src/standalone";

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

function click(target: Element) {
  return target.dispatchEvent(
    new MouseEvent("click", { bubbles: true, composed: true, cancelable: true }),
  );
}

const source = { id: "a", component: "<Card>", file: "Card.tsx", line: 1, column: 3 };
const manifest = () => Response.json({ version: 1, entries: { a: source } });

it("inspects SVG, renders metadata as text, and cleans up on repeated mounts", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => manifest()),
  );
  document.body.innerHTML = '<svg><path data-compozer-id="a" /></svg>';
  const path = document.querySelector("path")!;
  dispose = mountCompozer({ initiallyActive: true });
  mountCompozer()();
  expect(document.querySelectorAll("rehash-compozer")).toHaveLength(1);
  const root = document.querySelector("rehash-compozer")!.shadowRoot!;
  expect(click(path)).toBe(false);
  await vi.waitFor(() => expect(root.getElementById("heading")?.textContent).toContain("<Card>"));
  expect(root.querySelector("card")).toBeNull();
  expect(root.getElementById("tip")?.textContent).toContain("path");
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  expect(root.querySelector("form")?.hidden).toBe(true);
  expect(root.getElementById("toggle")?.textContent).toBe("Inspecting");
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  expect(click(path)).toBe(true);
  window.dispatchEvent(new KeyboardEvent("keydown", { ctrlKey: true, shiftKey: true, key: "C" }));
  expect(click(path)).toBe(false);
  dispose();
  expect(click(path)).toBe(true);
  dispose = mountCompozer();
  expect(document.querySelectorAll("rehash-compozer")).toHaveLength(1);
});

it("ignores a late manifest after cancellation and refreshes after HMR", async () => {
  let resolve!: (value: Response) => void;
  const slow = new Promise<Response>((done) => {
    resolve = done;
  });
  const fetchMock = vi.fn().mockReturnValueOnce(slow).mockResolvedValueOnce(manifest());
  vi.stubGlobal("fetch", fetchMock);
  const button = document.createElement("button");
  button.dataset.compozerId = "a";
  document.body.append(button);
  dispose = mountCompozer({ initiallyActive: true });
  const panel = document.querySelector("rehash-compozer")!.shadowRoot!.querySelector("form")!;
  click(button);
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  resolve(manifest());
  await new Promise((done) => setTimeout(done, 0));
  expect(panel.hidden).toBe(true);
  window.dispatchEvent(new Event("compozer:refresh"));
  click(button);
  await vi.waitFor(() => expect(panel.hidden).toBe(false));
  expect(fetchMock).toHaveBeenCalledTimes(2);
});
