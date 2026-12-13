import type { CompozerFeedback } from "../types";

type Changes = NonNullable<CompozerFeedback["styleChanges"]>;
type Styled = HTMLElement | SVGElement;

export function setupEditor(panel: HTMLFormElement, draft: HTMLTextAreaElement, position: (el: Element) => void) {
  draft.insertAdjacentHTML("beforebegin", `
    <div id="tabs" role="tablist" aria-label="Note tools">
      <button type="button" role="tab" id="feedback-tab" aria-controls="feedback-pane">Feedback</button>
      <button type="button" role="tab" id="editor-tab" aria-controls="editor-pane">Editor</button>
    </div>
    <div role="tabpanel" id="feedback-pane" aria-labelledby="feedback-tab"></div>
    <div role="tabpanel" id="editor-pane" aria-labelledby="editor-tab" hidden>
      <code id="markup"></code>
      <div id="spacing"></div>
      <div id="summary"><span>Live preview · px</span><button type="button" id="reset">Reset</button></div>
      <small>Save changes to approve the preview and restore the page. No files are edited.</small>
    </div>`);
  const feedback = panel.querySelector<HTMLElement>("#feedback-pane")!;
  feedback.append(draft);
  const pane = panel.querySelector<HTMLElement>("#editor-pane")!;
  const tabs = Array.from(panel.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  const reset = panel.querySelector<HTMLButtonElement>("#reset")!;
  const save = panel.querySelector<HTMLButtonElement>("#save")!;
  const summary = pane.querySelector("#summary span")!;
  const fields = new Map<string, HTMLInputElement>();
  let target: Styled | undefined;
  let initial: string | null = null;
  let applied: string | null = null;
  let diff: Changes = {};
  let initialized = false;

  // Preserve the exact inline attribute, including shorthand and !important. If the app
  // changed it meanwhile, revert only declarations still owned by this preview.
  function restore() {
    if (!target || !Object.keys(diff).length) return;
    if (target.getAttribute("style") === applied) {
      if (initial === null) target.removeAttribute("style");
      else target.setAttribute("style", initial);
    } else {
      const original = document.createElement("div").style;
      original.cssText = initial ?? "";
      for (const [key, change] of Object.entries(diff)) {
        if (target.style.getPropertyValue(key) === change.after && target.style.getPropertyPriority(key) === "important") {
          target.style.setProperty(key, original.getPropertyValue(key), original.getPropertyPriority(key));
        }
      }
    }
    diff = {};
  }

  function update() {
    if (!target) return;
    restore();
    initial = target.getAttribute("style");
    for (const [key, input] of fields) {
      const before = input.dataset.before!;
      const value = input.valueAsNumber;
      const after = value + "px";
      const changed = Number.isFinite(value) && input.validity.valid && parseFloat(before) !== value;
      input.closest("label")!.classList.toggle("modified", changed);
      if (!changed) continue;
      target.style.setProperty(key, after, "important");
      diff[key] = { before, after };
    }
    applied = target.getAttribute("style");
    const count = Object.keys(diff).length;
    summary.textContent = count ? count + (count === 1 ? " change" : " changes") + " · px" : "Live preview · px";
    reset.disabled = !count;
    save.textContent = count ? "Save changes" : "Save note";
    position(target);
  }

  for (const group of ["margin", "padding"]) {
    const row = document.createElement("fieldset");
    row.innerHTML = "<legend>" + (group === "margin" ? "Margin" : "Padding") + "</legend>";
    for (const side of ["Top", "Right", "Bottom", "Left"]) {
      const key = group + "-" + side.toLowerCase();
      const label = document.createElement("label");
      label.innerHTML = `${side}<input aria-label="${key}" type="number" step="any">
        <span><button type="button" aria-label="Decrease ${key}">−</button>
        <button type="button" aria-label="Increase ${key}">+</button></span><small></small>`;
      const input = label.querySelector("input")!;
      if (group === "padding") input.min = "0";
      input.oninput = update;
      input.onblur = () => {
        if (!input.validity.valid || input.value === "") {
          const before = input.dataset.before!;
          input.value = before.endsWith("px") ? String(parseFloat(before)) : "";
          input.dispatchEvent(new Event("input", { bubbles: true }));
        }
      };
      const step = (delta: number) => {
        let value = (input.valueAsNumber || 0) + delta;
        if (group === "padding") value = Math.max(0, value);
        input.value = String(Number(value.toFixed(5)));
        input.dispatchEvent(new Event("input", { bubbles: true }));
      };
      label.querySelectorAll("button").forEach((button, i) => {
        button.onclick = () => step(i ? 1 : -1);
      });
      input.onkeydown = (event) => {
        if (event.key === "ArrowUp" || event.key === "ArrowDown") {
          event.preventDefault();
          step((event.shiftKey ? 10 : 1) * (event.key === "ArrowUp" ? 1 : -1));
        }
      };
      fields.set(key, input);
      row.append(label);
    }
    pane.querySelector("#spacing")!.append(row);
  }

  function populate() {
    if (!target) return;
    const style = getComputedStyle(target);
    for (const [key, input] of fields) {
      const before = style.getPropertyValue(key);
      input.dataset.before = before;
      input.value = before.endsWith("px") ? String(parseFloat(before)) : "";
      input.placeholder = before;
      input.closest("label")!.querySelector("small")!.textContent = before;
    }
    initialized = true;
    update();
  }

  reset.onclick = () => {
    restore();
    populate();
    panel.dispatchEvent(new Event("input"));
  };

  function activate(index: number) {
    tabs.forEach((tab, i) => {
      tab.setAttribute("aria-selected", String(index === i));
      tab.tabIndex = index === i ? 0 : -1;
    });
    feedback.hidden = index !== 0;
    pane.hidden = index !== 1;
    if (!target) return;
    if (index === 1 && !initialized) populate();
    position(target);
  }
  tabs.forEach((tab, i) => {
    tab.onclick = () => activate(i);
    tab.onkeydown = (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      activate(1 - i);
      tabs[1 - i].focus();
    };
  });

  return {
    visible: () => !pane.hidden,
    changed: () => Object.keys(diff).length > 0,
    changes: () => Object.keys(diff).length ? diff : undefined,
    select(element?: Element) {
      restore();
      initialized = false;
      target = element instanceof HTMLElement || element instanceof SVGElement ? element : undefined;
      tabs[1].disabled = !target;
      save.textContent = "Save note";
      activate(0);
      if (target) {
        const attributes = ["id", "class", "role", "type"]
          .filter((name) => target!.hasAttribute(name))
          .map((name) => " " + name + "=" + JSON.stringify(target!.getAttribute(name)))
          .join("");
        pane.querySelector("#markup")!.textContent = "<" + target.localName + attributes + ">";
      }
    },
  };
}
