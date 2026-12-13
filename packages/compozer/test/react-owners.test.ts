// @vitest-environment jsdom
import { expect, it } from "vitest";
import { resolveReactSourceChain, trackReactCallSite } from "../src/react-owners";

const page = {
  id: "page", framework: "react", file: "Page.tsx", component: "Page", line: 7, column: 3,
};
const section = {
  id: "section", framework: "react", file: "Section.tsx", component: "Section", line: 2, column: 12,
};
const entries = { page, section };

function owner(id: string) {
  const props = Object.freeze({ className: "shared" });
  const element = Object.freeze({ props });
  expect(trackReactCallSite(element, id)).toBe(element);
  expect(Object.keys(props)).toEqual(["className"]);
  return { memoizedProps: props };
}

it("follows owner links and skips untracked wrappers without reading generated positions", () => {
  const node = document.createElement("div");
  const wrapper = { _debugOwner: owner("page"), _debugSource: { lineNumber: 300 } };
  const child = { ...owner("section"), _debugOwner: wrapper };
  Object.assign(node, { __reactFiber$demo: { _debugOwner: child } });
  expect(resolveReactSourceChain(node, entries)).toEqual([section, page]);
  expect(resolveReactSourceChain(node, { page })).toEqual([page]);
  expect(resolveReactSourceChain(node, {})).toEqual([]);
});

it("uses the committed alternate when the same node is rendered by a new caller", () => {
  const node = document.createElement("div");
  const next = { memoizedProps: {}, _debugOwner: owner("section") };
  const previous = { memoizedProps: {}, _debugOwner: owner("page"), alternate: next };
  Object.assign(node, { __reactFiber$demo: previous, __reactProps$demo: next.memoizedProps });
  expect(resolveReactSourceChain(node, entries)).toEqual([section]);
  Object.assign(node, { __reactProps$demo: previous.memoizedProps });
  expect(resolveReactSourceChain(node, entries)).toEqual([page]);
});

it("handles absent or cyclic development metadata", () => {
  const node = document.createElement("div");
  expect(resolveReactSourceChain(node, entries)).toEqual([]);
  const cycle = owner("page");
  Object.assign(cycle, { _debugOwner: cycle });
  Object.assign(node, { __reactFiber$demo: { _debugOwner: cycle } });
  expect(resolveReactSourceChain(node, entries)).toEqual([page]);
});
