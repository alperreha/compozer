export const styles = `
:host {
  all: initial !important;
  position: fixed !important;
  inset: 0 !important;
  z-index: 2147483646 !important;
  display: block !important;
  pointer-events: none !important;
  color-scheme: dark !important;
  font: 13px/1.45 system-ui, sans-serif !important;
  color: #f8fafc !important;
}
[data-rehash-compozer-mount] {
  --surface: #0f172a; --raised: #1e293b; --input: #020617; --border: #334155;
  --outline: #475569; --text: #f8fafc; --muted: #cbd5e1; --link: #93c5fd; --danger: #fda4af;
  color: var(--text);
}
[data-theme="light"] {
  color-scheme: light;
  --surface: #fff; --raised: #eff6ff; --input: #f8fafc; --border: #e2e8f0;
  --outline: #94a3b8; --text: #0f172a; --muted: #475569; --link: #1d4ed8; --danger: #be123c;
}
* { box-sizing: border-box; }
[hidden] { display: none !important; }
button, textarea { font: inherit; color: inherit; border: 0; }
button {
  border-radius: 8px;
  padding: 8px 12px;
  background: transparent;
  cursor: pointer;
  font-weight: 550;
}
button:not(:disabled):hover { background-color: var(--border); }
button:disabled { opacity: .55; cursor: default; }
button:focus-visible, textarea:focus-visible, select:focus-visible { outline: 2px solid #60a5fa; outline-offset: 2px; }
button.primary, #tip { color: white; }
button.primary { background: #2563eb; }
button.primary:not(:disabled):hover { background: #1d4ed8; }
#toolbar, #panel, #toast, #notes, #preferences {
  position: fixed;
  background: var(--surface);
  border: 1px solid var(--border);
  box-shadow: 0 12px 36px #02061752;
}
#toolbar, #panel, #notes { pointer-events: auto; }
#toolbar {
  bottom: 16px;
  right: 16px;
  max-width: calc(100vw - 32px);
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: end;
  padding: 5px;
  gap: 4px;
  border-radius: 22px;
}
#toolbar[style] { right: auto; bottom: auto; width: max-content; }
#move, #settings { display: grid; place-items: center; padding: 8px; color: var(--muted); }
#move { cursor: grab; touch-action: none; user-select: none; }
#move:active { cursor: grabbing; }
svg { display: block; width: 18px; height: 18px; pointer-events: none; }
#settings[aria-expanded=true] { background: var(--raised); color: var(--link); }
#preferences {
  width: min(176px, calc(100vw - 16px)); padding: 6px; border-radius: 14px;
  pointer-events: auto; overflow: auto; z-index: 2;
}
#preferences strong { display: block; margin: 5px 10px 7px; font-size: 12px; color: var(--muted); }
#preferences button { display: flex; gap: 10px; align-items: center; width: 100%; padding: 8px 10px; }
#preferences svg { fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; }
#preferences [aria-pressed=true] { background: var(--raised); color: var(--link); }
#preferences [aria-pressed=true]::after { content: "✓"; margin-left: auto; }
#toolbar button { border-radius: 18px; }
#toggle::before {
  content: "";
  display: inline-block;
  background: #94a3b8;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-right: 7px;
}
#toggle[aria-pressed=true]::before { background: #60a5fa; box-shadow: 0 0 0 4px #2563eb40; }
#count { padding: 2px 6px; border-radius: 14px; background: var(--raised); color: var(--link); }
#notes {
  padding: 14px 16px; border-radius: 16px;
  width: min(416px, calc(100vw - 32px)); overflow: auto;
}
.notes-heading { display: flex; justify-content: space-between; align-items: center; }
#list { margin: 6px 0 16px; }
#list label { display: flex; gap: 9px; padding: 10px 0; border-top: 1px solid var(--border); cursor: pointer; }
#list input { align-self: start; accent-color: #60a5fa; }
#list span { overflow-wrap: anywhere; white-space: pre-wrap; }
#list code { display: block; font-size: 11px; color: var(--link); margin-bottom: 4px; }
#notes small { display: block; color: var(--muted); }
#preview { margin: 6px 0; height: 144px; font: 12px/1.45 ui-monospace, monospace; }
#clear { color: var(--danger); }
#highlight, #tip { position: fixed; border-radius: 5px; }
#highlight { box-shadow: inset 0 0 0 2px #2563eb; background: #2563eb1a; }
#tip {
  background: #1d4ed8;
  font: 600 11px/16px ui-monospace, monospace;
  max-width: calc(100vw - 8px);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 5px 8px;
}
#panel {
  display: flex;
  flex-direction: column;
  width: 380px;
  max-width: calc(100vw - 24px);
  max-height: calc(100vh - 24px);
  overflow: hidden;
  overflow-wrap: anywhere;
  border-radius: 14px;
}
#panel-body {
  display: flex; flex-direction: column; flex: 1 1 auto;
  overflow: auto; padding: 16px 16px 0;
}
#panel-body > * { flex-shrink: 0; }
#feedback-pane { display: flex; flex-direction: column; flex-grow: 1; }
#panel textarea { flex-grow: 1; resize: none; }
#panel #actions { flex: none; padding: 4px 24px 16px 16px; }
#resize-panel {
  position: absolute; bottom: 0; right: 0; display: grid; place-items: center;
  width: 24px; height: 24px; padding: 0 4px 4px 0; border-radius: 6px 0 0;
  color: var(--muted); cursor: nwse-resize; touch-action: none; user-select: none;
}
#resize-panel svg { width: 15px; height: 15px; }
#resize-panel:focus-visible { outline-offset: -3px; }
#resize-panel:hover, #resize-panel:active { color: var(--link);
}
#heading { font-size: 15px; font-weight: 650; }
#source-picker { display: grid; gap: 5px; margin: 10px 0 6px; color: var(--muted); font-size: 12px; }
#source { min-width: 0; width: 100%; padding: 7px; border: 1px solid var(--outline); border-radius: 8px;
  background: var(--raised); color: var(--text); font: inherit; text-overflow: ellipsis; }
#location { color: var(--link); font: 12px/1.5 ui-monospace, monospace; margin-top: 4px; }
textarea { display: block; width: 100%; resize: vertical; min-height: 90px; margin: 14px 0;
  background: var(--input); border: 1px solid var(--outline); border-radius: 8px; padding: 10px; }
#actions { display: flex; flex-wrap: wrap; gap: 4px; justify-content: end; }
#open { background: var(--raised); margin-right: auto; }
#toast { bottom: 80px; left: 50%; transform: translateX(-50%); padding: 10px 14px; border-radius: 10px; }

#tabs { display: flex; gap: 4px; background: var(--input); border-radius: 10px; padding: 4px; margin-top: 12px; }
#tabs button { flex: 1; padding: 6px; color: var(--muted); }
#tabs [aria-selected=true] { color: var(--link); background: var(--raised); }
#markup { display: block; margin: 10px 0; color: var(--link); font-size: 12px; max-height: 52px; overflow: auto; }
#spacing fieldset { border: 0; padding: 0; margin: 10px 0; display: grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap: 6px; }
#spacing legend { padding: 0; font-weight: 650; margin-bottom: 5px; }
#spacing label { min-width: 0; color: var(--muted); font-size: 11px; }
#spacing input { width: 100%; color: var(--text); background: var(--input); font: 13px ui-monospace, monospace; border: 1px solid var(--outline); border-radius: 7px 7px 0 0; padding: 6px; margin-top: 3px; appearance: textfield; }
#spacing input::-webkit-inner-spin-button { appearance: none; }
#spacing span { display: flex; gap: 1px; overflow: hidden; border-radius: 0 0 7px 7px; }
#spacing button { flex: 1; padding: 1px; font-size: 16px; border-radius: 0; background: var(--raised); }
#spacing button:hover { color: white; background: #2563eb; }
#spacing small { display: block; min-height: 16px; visibility: hidden; text-decoration: line-through; font-size: 11px; }
#spacing .modified small { visibility: visible; }
#spacing .modified input { border-color: #60a5fa; color: var(--link); }
#spacing input:invalid { border-color: #f43f5e; }
#summary { display: flex; align-items: center; justify-content: space-between; color: var(--link); }
#editor-pane > small { display: block; color: var(--muted); margin-bottom: 12px; }
#download { color: var(--link); }

#panel.shift-selecting { pointer-events: none; opacity: .24; }
.selected-item, .selection-area {
  position: fixed; border-radius: 4px; box-shadow: inset 0 0 0 2px #2563eb; background: #2563eb20;
}
.selection-area { border: 1px dashed #60a5fa; background: #60a5fa1c; box-shadow: none; }
#selection-layer span {
  position: absolute; left: 0; top: 0; padding: 1px 6px; border-radius: 4px;
  font-size: 11px; font-weight: 650; color: white; background: #1d4ed8; white-space: nowrap;
}
.selection-area span { top: auto !important; bottom: 0; }
#group small { color: var(--muted); }
#members { max-height: min(32vh, 240px); overflow: auto; margin-top: 10px; }
#members > div { display: grid; grid-template-columns: minmax(0,1fr) auto; align-items: center; border-top: 1px solid var(--border); padding: 6px 0; }
#members span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#members select { grid-column: 1 / -1; min-width: 0; width: 100%; font-size: 11px;
  color: var(--link); background: var(--raised); border: 0; padding: 5px; border-radius: 5px; }
#members button { padding: 2px 9px; font-size: 16px; }
`;
