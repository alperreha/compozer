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
button:not(:disabled):hover { background-color: #334155; }
button:disabled { opacity: .55; cursor: default; }
button:focus-visible, textarea:focus-visible, select:focus-visible { outline: 2px solid #60a5fa; outline-offset: 2px; }
button.primary { background: #2563eb; }
button.primary:not(:disabled):hover { background: #1d4ed8; }
#toolbar, #panel, #toast, #notes {
  position: fixed;
  background: #0f172a;
  border: 1px solid #334155;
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
#count { padding: 2px 6px; border-radius: 14px; background: #1e293b; color: #bfdbfe; }
#notes {
  bottom: 74px; right: 16px; padding: 14px 16px; border-radius: 16px;
  width: min(416px, calc(100vw - 32px)); max-height: calc(100vh - 96px); overflow: auto;
}
.notes-heading { display: flex; justify-content: space-between; align-items: center; }
#list { margin: 6px 0 16px; }
#list label { display: flex; gap: 9px; padding: 10px 0; border-top: 1px solid #334155; cursor: pointer; }
#list input { align-self: start; accent-color: #60a5fa; }
#list span { overflow-wrap: anywhere; white-space: pre-wrap; }
#list code { display: block; font-size: 11px; color: #93c5fd; margin-bottom: 4px; }
#notes small { display: block; color: #cbd5e1; }
#preview { margin: 6px 0; height: 144px; font: 12px/1.45 ui-monospace, monospace; }
@media (max-width: 480px) {
  #notes { bottom: 120px; max-height: calc(100vh - 140px); }
}
#clear { color: #fda4af; }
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
  width: min(380px, calc(100vw - 24px));
  max-height: calc(100vh - 24px);
  overflow: auto;
  overflow-wrap: anywhere;
  border-radius: 14px;
  padding: 16px;
}
#heading { font-size: 15px; font-weight: 650; }
#source-picker { display: grid; gap: 5px; margin: 10px 0 6px; color: #cbd5e1; font-size: 12px; }
#source { min-width: 0; width: 100%; padding: 7px; border: 1px solid #475569; border-radius: 8px;
  background: #1e293b; color: #f8fafc; font: inherit; text-overflow: ellipsis; }
#location { color: #93c5fd; font: 12px/1.5 ui-monospace, monospace; margin-top: 4px; }
textarea { display: block; width: 100%; resize: vertical; min-height: 90px; margin: 14px 0;
  background: #020617; border: 1px solid #475569; border-radius: 8px; padding: 10px; }
#actions { display: flex; flex-wrap: wrap; gap: 4px; justify-content: end; }
#open { background: #1e293b; margin-right: auto; }
#toast { bottom: 80px; left: 50%; transform: translateX(-50%); padding: 10px 14px; border-radius: 10px; }
`;
