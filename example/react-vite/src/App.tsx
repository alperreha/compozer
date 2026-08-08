import { TwitterCard } from "./TwitterCard";

export function App() {
  return (
    <main className="page-shell">
      <header className="hero">
        <span className="eyebrow">REHASH COMPOZER PLAYGROUND</span>
        <h1>Arayüzün üstüne konuş.</h1>
        <p>
          Sağ alttan feedback modunu aç, kartın bir parçasını seç ve yorumu doğrudan kaynak
          konumuna bağla.
        </p>
        <div className="instructions">
          <kbd>⌘ / Ctrl</kbd><span>+</span><kbd>Shift</kbd><span>+</span><kbd>C</kbd>
          <small>veya sağ alttaki düğme</small>
        </div>
      </header>

      <section className="demo-stage" aria-label="Feedback test alanı">
        <div className="stage-label">TEST EDİLECEK BİLEŞEN</div>
        <TwitterCard />
      </section>
    </main>
  );
}
