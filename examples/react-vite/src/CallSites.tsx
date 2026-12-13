import type { SourceLocation } from "@alperreha/compozer";

const owners = new WeakMap<Element, SourceLocation[]>();

export function resolveSourceChain(element: Element) {
  return owners.get(element) ?? [];
}

function TBPFlex({ label, chain }: { label: string; chain: SourceLocation[] }) {
  return (
    <div ref={(node) => { if (node) owners.set(node, chain); }} className="shared-flex">
      {label}
    </div>
  );
}

function Section({ caller }: { caller: SourceLocation }) {
  return <TBPFlex label="Via Section" chain={[site("Section", 18, 10), caller]} />;
}

export function CallSites() {
  return (
    <div className="call-sites">
      <p>Inspect either instance and choose a note source.</p>
      <TBPFlex label="Direct" chain={[site("CallSites", 25, 7)]} />
      <Section caller={site("CallSites", 26, 7)} />
    </div>
  );
}

// Explicit fixture positions checked by Playwright. In an app, use the host's owner metadata.
function site(component: string, line: number, column: number): SourceLocation {
  return { file: "src/CallSites.tsx", component, line, column, framework: "react" };
}
