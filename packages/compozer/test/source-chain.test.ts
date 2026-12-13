// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { mountCompozer, type CompozerOverlayOptions, type SourceLocation } from "../src/standalone";
import { trackReactCallSite } from "../src/react-owners";

const definition = {
  id: "shared",
  file: "Flex.tsx",
  line: 43,
  column: 5,
  component: "TBPFlex",
  framework: "react",
};
const caller = { file: "src/Page.tsx", line: 80, column: 5, component: "Page" };
const key = "source-chain-test";
let dispose: () => void;

async function setup(options: CompozerOverlayOptions = {}) {
  document.body.innerHTML =
    '<div id="a" data-compozer-id="shared">A</div><div id="b" data-compozer-id="shared">B</div>';
  const fetch = vi.fn(async () => Response.json({
    version: 1,
    entries: { shared: definition, page: { ...caller, framework: "react", id: "page" } },
  }));
  vi.stubGlobal("fetch", fetch);
  vi.stubGlobal("CSS", { escape: (id: string) => id });
  dispose = mountCompozer({ initiallyActive: true, storageKey: key, ...options });
  const root = document.querySelector("rehash-compozer")!.shadowRoot!;
  const picker = root.querySelector("select")!;
  const draft = root.querySelector("form textarea") as HTMLTextAreaElement;
  const a = document.getElementById("a")!;
  const b = document.getElementById("b")!;
  const save = () => {
    draft.value = "Move right";
    draft.dispatchEvent(new Event("input"));
    root.getElementById("save")!.click();
  };
  const notes = () => JSON.parse(localStorage.getItem(key)!);
  await new Promise((resolve) => setTimeout(resolve, 0));
  return { root, picker, draft, a, b, save, notes, fetch };
}

afterEach(() => {
  dispose();
  document.body.replaceChildren();
  localStorage.removeItem(key);
  vi.unstubAllGlobals();
});

it("automatically resolves React owners when no custom callback is provided", async () => {
  const { a, picker, notes, save } = await setup({ defaultSource: "nearest-caller" });
  const { props } = trackReactCallSite({ props: {} }, "page");
  Object.assign(a, { __reactFiber$test: { _debugOwner: { memoizedProps: props } } });
  a.click();
  expect(picker.selectedIndex).toBe(1);
  save();
  expect(notes()[0]).toMatchObject({ source: caller, sourceKind: "call-site" });
});

it("respects a custom resolver even when it intentionally returns no callers", async () => {
  const { a, picker } = await setup({ resolveSourceChain: () => [] });
  const { props } = trackReactCallSite({ props: {} }, "page");
  Object.assign(a, { __reactFiber$test: { _debugOwner: { memoizedProps: props } } });
  a.click();
  await Promise.resolve();
  expect(picker.options).toHaveLength(0);
});

it("resolves on click per instance, copies metadata and keeps distinct columns", async () => {
  const second = { ...caller, column: 32 };
  const resolveSourceChain = vi.fn((element: Element, native: SourceLocation) => {
    const duplicate = { ...native };
    native.file = "mutated.tsx";
    return element.id === "a" ? [duplicate, caller, caller, second] : [second];
  });
  const { a, b, picker, notes, save, fetch } = await setup({
    resolveSourceChain,
    defaultSource: "nearest-caller",
  });
  a.dispatchEvent(new MouseEvent("pointermove", { bubbles: true }));
  expect(resolveSourceChain).not.toHaveBeenCalled();
  a.click();
  await vi.waitFor(() => expect(picker.options).toHaveLength(3));
  expect(picker.selectedIndex).toBe(1);
  expect(picker.options[0].text).toContain("Flex.tsx:43:5");
  save();
  b.click();
  await vi.waitFor(() => expect(picker.options).toHaveLength(2));
  expect(picker.options[0].text).toContain("Flex.tsx:43:5");
  expect(picker.options[1].text).toContain("Page.tsx:80:32");
  second.column = 999;
  save();
  expect(notes()).toMatchObject([
    { source: { ...caller, framework: "react" }, sourceKind: "call-site", element: { text: "A" } },
    { source: { ...caller, column: 32 }, sourceKind: "call-site", element: { text: "B" } },
  ]);
  expect(resolveSourceChain).toHaveBeenCalledTimes(2);
  expect(fetch).toHaveBeenCalledTimes(1);
});

it.each([
  ["missing", undefined],
  ["empty", () => []],
  [
    "throw",
    () => {
      throw new Error("no metadata");
    },
  ],
  [
    "rejection",
    async () => {
      throw new Error("offline");
    },
  ],
  [
    "invalid paths and coordinates",
    () => [
      ...["/private/src.tsx", "../secret", "C:\\src.tsx", "file:///root", "src/../secret"].map(
        (file) => ({ ...caller, file }),
      ),
      { ...caller, line: 0 },
      { ...caller, column: 1.5 },
      { ...caller, component: "" },
    ],
  ],
] as const)("preserves native selection with a %s resolver", async (_, resolveSourceChain) => {
  const { a, picker, notes, save } = await setup({
    resolveSourceChain,
    defaultSource: "nearest-caller",
  });
  a.click();
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(picker.options).toHaveLength(0);
  save();
  expect(notes()[0].source).toMatchObject(definition);
});

it("ignores a cancelled resolver and keeps the active draft while waiting for callers", async () => {
  let finish!: (sources: SourceLocation[]) => void;
  const slow = new Promise<SourceLocation[]>((resolve) => {
    finish = resolve;
  });
  const { a, b, picker, draft, root } = await setup({
    resolveSourceChain: (element) => (element === a ? slow : [{ ...caller, column: 22 }]),
  });
  a.click();
  root.getElementById("cancel")!.click();
  b.click();
  draft.value = "Still typing";
  await vi.waitFor(() => expect(picker.options).toHaveLength(2));
  finish([caller]);
  await slow;
  expect(picker.options[1].text).toContain("80:22");
  expect(picker.selectedIndex).toBe(0);
  expect(draft.value).toBe("Still typing");
  expect(root.activeElement).toBe(draft);
});

it("allows saving the definition immediately and discards late results", async () => {
  let finish!: (sources: SourceLocation[]) => void;
  const slow = new Promise<SourceLocation[]>((resolve) => {
    finish = resolve;
  });
  const { a, picker, notes, save, root } = await setup({ resolveSourceChain: () => slow });
  a.click();
  save();
  finish([caller]);
  await slow;
  expect(picker.options).toHaveLength(0);
  expect(root.querySelector("form")!.hidden).toBe(true);
  expect(notes()[0].source).toMatchObject(definition);
});

it("can switch back to the definition without changing the draft or a saved call site", async () => {
  const { a, picker, notes, save, draft } = await setup({
    resolveSourceChain: () => [caller],
    defaultSource: "nearest-caller",
  });
  a.click();
  await vi.waitFor(() => expect(picker.selectedIndex).toBe(1));
  save();
  a.click();
  await vi.waitFor(() => expect(picker.selectedIndex).toBe(1));
  draft.value = "Move right";
  picker.selectedIndex = 0;
  picker.dispatchEvent(new Event("change"));
  expect(draft.value).toBe("Move right");
  save();
  expect(notes()).toMatchObject([
    { source: caller, sourceKind: "call-site", status: "pending" },
    { source: definition, sourceKind: "definition", status: "pending" },
  ]);
});
