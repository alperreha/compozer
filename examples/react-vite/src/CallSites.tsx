function TBPFlex({ label }: { label: string }) {
  return <div className="shared-flex">{label}</div>;
}

function Section() {
  return <TBPFlex label="Via Section" />;
}

export function CallSites() {
  return (
    <div className="call-sites">
      <p>Inspect either instance and choose a note source.</p>
      <TBPFlex label="Direct" />
      <Section />
    </div>
  );
}
