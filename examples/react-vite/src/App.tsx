import { CallSites } from "./CallSites";
import { TwitterCard } from "./TwitterCard";

export function App() {
  return (
    <main className="page-shell">
      <a
        className="docs-link"
        href={
          import.meta.env.DEV
            ? "http://localhost:3000/docs/"
            : "https://compozer.yazgan.xyz/docs/"
        }
        target="_blank"
        rel="noreferrer"
      >
        Documentation ↗
      </a>
      <header className="hero">
        <span className="eyebrow">REACT · VITE</span>
        <h1>Leave a note on the page.</h1>
        <p>Turn on Inspect, then click any part of the card to attach a note to its source code.</p>
        <div className="instructions">
          <kbd>⌘ / Ctrl</kbd>
          <span>+</span>
          <kbd>Shift</kbd>
          <span>+</span>
          <kbd>C</kbd>
          <small>or use Inspect below</small>
        </div>
      </header>

      <section className="demo-stage" aria-label="Feedback playground">
        <div className="stage-label">SAMPLE COMPONENT</div>
        <TwitterCard />
        {import.meta.env.DEV && <CallSites />}
      </section>
    </main>
  );
}
