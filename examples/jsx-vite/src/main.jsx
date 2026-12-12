import "../../shared/playground.css";

// This example only uses native tags, string attributes and text or DOM children.
function dom(tag, attrs, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs ?? {})) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

function Counter() {
  const count = <output aria-live="polite">0</output>;
  const button = <button type="button">Increment</button>;
  button.addEventListener("click", () => {
    count.value = String(Number(count.value) + 1);
  });

  return (
    <article class="tweet-card">
      <div class="tweet-content">
        <strong>Click counter</strong>
        <p>Total clicks · {count}</p>
        <div class="choices">{button}</div>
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
        <span class="eyebrow">JSX · DOM · VITE</span>
        <h1>Try the counter.</h1>
        <p>
          Click Increment, turn on Inspect and click again. The feedback form opens without changing
          the count.
        </p>
      </header>
      <section class="demo-stage" aria-label="Counter">
        <div class="stage-label">MANUAL MOUNT</div>
        {Counter()}
      </section>
    </main>
  );
}

document.getElementById("root").append(App());

if (import.meta.env.DEV) {
  const { mountCompozer } = await import("@alperreha/compozer/standalone");
  const unmount = mountCompozer({ project: "jsx-vite-example" });
  import.meta.hot?.dispose(unmount);
}
