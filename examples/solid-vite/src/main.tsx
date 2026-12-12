import { createSignal, For, Show } from "solid-js";
import { render } from "solid-js/web";
import "../../shared/playground.css";

function Poll() {
  const [vote, setVote] = createSignal("");
  return (
    <article class="tweet-card">
      <div class="avatar" aria-hidden="true">
        AR
      </div>
      <div class="tweet-content">
        <header class="tweet-author">
          <strong>Alper Reha</strong>
          <span>· Poll</span>
        </header>
        <p>Which framework would you like to see next?</p>
        <div class="choices">
          <For each={["Svelte", "Vue"]}>
            {(name) => (
              <button type="button" aria-pressed={vote() === name} onClick={() => setVote(name)}>
                {name}
              </button>
            )}
          </For>
        </div>
        <Show when={vote()}>
          <p role="status">You voted for {vote()}.</p>
        </Show>
      </div>
    </article>
  );
}

function App() {
  return (
    <main class="page-shell">
      <a
        class="docs-link"
        href={
          import.meta.env.DEV
            ? "http://localhost:3000/compozer/docs/"
            : "https://alperreha.github.io/compozer/docs/"
        }
        target="_blank"
        rel="noreferrer"
      >
        Documentation ↗
      </a>
      <header class="hero">
        <span class="eyebrow">SOLID · VITE</span>
        <h1>Cast your vote.</h1>
        <p>
          Vote in the poll, turn on Inspect and click the result to see where it appears in the
          source.
        </p>
      </header>
      <section class="demo-stage" aria-label="Poll">
        <div class="stage-label">DYNAMIC CONTENT</div>
        <Poll />
      </section>
    </main>
  );
}

render(() => <App />, document.getElementById("root")!);
