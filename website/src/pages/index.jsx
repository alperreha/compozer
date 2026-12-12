import React, { useEffect, useRef, useState } from "react";
import Link from "@docusaurus/Link";
import useBaseUrl from "@docusaurus/useBaseUrl";
import Layout from "@theme/Layout";
import { formatPrompt } from "../../../packages/compozer/src/runtime/copy";
import styles from "./index.module.css";

const icons = {
  arrow: "M4 12h16m-7-7 7 7-7 7",
  diagonal: "M6 18 18 6M6 6h12v12",
  copy: "M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2ZM15 5V4q0-2-2-2H4Q2 2 2 4v9q0 2 2 2h1",
  check: "m4 12 5 5L20 6",
  code: "m7 8-5 4 5 4m10-8 5 4-5 4m-3-12-4 16",
  inspect: "M3 8V3h5m8 0h5v5M3 16v5h5m1-12 13 5-5.5 2.5L14 22Z",
  terminal: "M4 4h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V6q0-2 2-2Zm3 5 3 3-3 3m6 0h4",
  layers: "m2 7 10-5 10 5-10 5Zm0 5 10 5 10-5M2 17l10 5 10-5",
  chat: "M9 4H5Q3 4 3 6v15l5-4h10q2 0 2-2v-3m-5-11c0 4-2 6-6 6 4 0 6 2 6 6 0-4 2-6 6-6-4 0-6-2-6-6Z",
};

function Icon({ name, size = 18 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={icons[name]} />
    </svg>
  );
}

function CopyButton({ text, label, className }) {
  const [status, setStatus] = useState("idle");
  const fallback = useRef(null);
  useEffect(() => {
    if (status === "manual") fallback.current.select();
    if (status === "copied") {
      const timeout = setTimeout(() => setStatus("idle"), 2200);
      return () => clearTimeout(timeout);
    }
  }, [status]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
    } catch {
      setStatus("manual");
    }
  }

  return (
    <div className={styles.copy}>
      <button type="button" className={className} onClick={copy} disabled={!text} aria-live="polite">
        {status === "copied" ? "Copied!" : label}
        <Icon name={status === "copied" ? "check" : "copy"} size={16} />
      </button>
      {status === "manual" && (
        <label className={styles.fallback}>
          Press Ctrl+C or ⌘C to copy.
          <textarea ref={fallback} value={text} readOnly onBlur={() => setStatus("idle")} />
        </label>
      )}
    </div>
  );
}

const targets = {
  image: { tag: "img", line: 12, text: "", note: "Round the corners of the image." },
  title: { tag: "h2", line: 16, text: "The Dolomites", note: "Make the title slightly larger." },
  detail: { tag: "p", line: 17, text: "Northern Italy · 5 days", note: "Show the duration first." },
  action: { tag: "button", line: 20, text: "View trip", note: "Change the button text to “Explore trip”." },
};

function InspectorDemo() {
  const image = useBaseUrl("/img/alpine.svg");
  const [selected, select] = useState("action");
  const [notes, setNotes] = useState({});
  const { line, tag, text, note } = targets[selected];
  const message = notes[selected] ?? note;
  const source = { file: "src/TripCard.tsx", line, column: 9, component: "TripCard", framework: "react" };
  const prompt = formatPrompt([{
    id: "demo",
    message,
    source,
    page: { url: "http://localhost:5173/trips" },
    element: { tag, text, selector: ".trip-card " + tag },
  }], "Travel demo");

  function target(id, children) {
    return (
      <button type="button" className={styles[id]} aria-pressed={selected === id} onClick={() => select(id)}>
        {children}
        {selected === id && (
          <span aria-hidden="true" className={styles.selection}>
            <i /><i /><i /><i />
            <svg width="30" height="33" viewBox="0 0 30 33">
              <path d="M3 2 27 18 16 19 11 30Z" stroke="white" strokeWidth="2.3" strokeLinejoin="round" fill="#393ffa" />
            </svg>
          </span>
        )}
      </button>
    );
  }

  return (
    <section className={styles.demo} aria-label="Interactive demo">
      <div className={styles.bar}>
        <span className={styles.dots} aria-hidden="true" />
        localhost:5173/trips
        <span><Icon name="inspect" size={15} /> Inspect</span>
      </div>
      <div className={styles.trip}>
        {target("image", <img src={image} alt="Sunset over the Dolomites" />)}
        <div>
          {target("title", targets.title.text)}
          {target("detail", targets.detail.text)}
        </div>
        {target("action", <>{targets.action.text} <Icon name="diagonal" size={16} /></>)}
      </div>
      <div className={styles.inspector}>
        <span aria-live="polite"><Icon name="code" /> {source.file}:{line}:{source.column}</span>
        <div>
          <input aria-label="Edit demo note" value={message} placeholder="Leave a note…"
            onChange={(event) => setNotes({ ...notes, [selected]: event.target.value })} />
          <CopyButton key={selected + message} text={message.trim() ? prompt : ""} label="Copy for AI" className={styles.ai} />
        </div>
      </div>
    </section>
  );
}

const docs = [
  ["/docs", "terminal", "Installation", "Add Compozer to an existing Vite project."],
  ["/docs/usage", "inspect", "Usage", "Select elements, write notes and copy feedback."],
  ["/docs/adapters", "layers", "Adapters and Node.js", "Explore framework support and source mapping."],
  ["/docs/agent-setup", "chat", "Agent instructions", "Give your coding agent a ready-to-use setup guide."],
];

export default function Home() {
  const command = "npm i -D @alperreha/compozer";
  return (
    <Layout title="Visual feedback for Vite" description="Select an element in your React, Solid or JSX app and copy source-linked notes into your AI chat.">
      <main className={styles.home}>
        <div className={styles.hero}>
          <div className={styles.intro}>
            <div className={styles.eyebrow}><Icon name="inspect" /> Visual feedback for Vite</div>
            <h1>Point to the UI.<br /><span>Find the code.</span></h1>
            <p>Select an element, leave a note and copy the exact file and line into your AI chat.</p>
            <div className={styles.actions}>
              <Link to="/docs">Get started <Icon name="arrow" /></Link>
              <CopyButton text={command} label={command} className={styles.command} />
            </div>
          </div>
          <div className={styles.preview}>
            <InspectorDemo />
            <p>Try it — select an element and edit its note.</p>
          </div>
        </div>
        <section className={styles.docs} aria-labelledby="docs">
          <h2 id="docs">Documentation</h2>
          <div>
            {docs.map(([to, icon, title, summary]) => (
              <Link key={to} to={to}>
                <div><Icon name={icon} size={24} /><Icon name="arrow" /></div>
                <h3>{title}</h3>
                <p>{summary}</p>
              </Link>
            ))}
          </div>
        </section>
      </main>
    </Layout>
  );
}
