import { expect, test } from "@playwright/test";
import { readFileSync, readdirSync } from "node:fs";

const examples = [
  {
    framework: "react",
    port: 5300,
    button: "Like",
    file: "src/TwitterCard.tsx",
    component: "TwitterCard",
  },
  { framework: "solid", port: 5301, button: "Vue", file: "src/main.tsx", component: "Poll" },
  { framework: "jsx", port: 5302, button: "Increment", file: "src/main.jsx", component: "Counter" },
];

for (const { framework, port, button, file, component } of examples) {
  test(`${framework} production build has no inspector`, () => {
    const dist = `examples/${framework}-vite/dist`;
    const files = readdirSync(dist, { recursive: true })
      .map(String)
      .filter((file) => /\.(js|html)$/.test(file));
    expect(files).toContain("index.html");
    for (const file of files) {
      expect(readFileSync(`${dist}/${file}`, "utf8")).not.toMatch(
        /data-compozer-id|__compozer|rehash-compozer|trackReactCallSite|compozer\/react-owners/,
      );
    }
  });

  test(`${framework} selects a source and retries a saved note`, async ({ page }) => {
    // Never write to an example's feedback store or contact its editor adapter.
    let attempts = 0;
    const requests: string[] = [];
    await page.route("**/__compozer/feedback", async (route) => {
      const request = route.request();
      requests.push(request.method());
      if (request.method() === "POST") {
        const [item] = request.postDataJSON().feedbacks;
        expect(item).toMatchObject({
          message: "Try a smaller button",
          source: { file, framework, component },
        });
        if (!attempts++) return route.fulfill({ status: 503 });
      }
      return route.fulfill({ json: { ok: true } });
    });
    await page.route("**/__compozer/open", (route) => route.fulfill({ json: {} }));
    await page.goto(`http://localhost:${port}`);
    const host = page.locator("rehash-compozer");
    const target = page.getByRole("button", { name: button, exact: true });
    await expect(host).toHaveCount(1);
    const submit = host.locator("#submit");
    await expect(submit).toBeHidden();
    await target.click();
    if (framework === "solid") await expect(page.getByText("You voted for Vue.")).toBeVisible();
    const before = await page.locator("main").innerText();
    await host.getByText("Inspect", { exact: true }).click();
    await target.hover();
    await expect(host.getByText(file)).toContainText("click to select");
    await target.click();
    expect(await page.locator("main").innerText()).toBe(before);
    const editor = host.getByRole("textbox", { name: "Feedback" });
    await expect(editor).toBeFocused();
    const opened = page.waitForRequest("**/__compozer/open");
    await host.getByText("Open in editor").click();
    const source = (await opened).postDataJSON();
    expect(source).toMatchObject({ file, component, framework });
    const code = readFileSync(`examples/${framework}-vite/${file}`, "utf8");
    expect(code.split("\n")[source.line - 1].slice(source.column - 1)).toMatch(/^<button\b/);
    await expect(
      host.getByText(`${file}:${source.line}:${source.column}`, { exact: true }),
    ).toBeVisible();
    await editor.fill("Try a smaller button");
    await host.getByRole("button", { name: "Save note" }).click();
    await expect(submit).toBeHidden();
    await page.reload();
    await expect(submit).toBeHidden();
    expect(requests).toEqual([]);
    // Reveal the retained control only in this isolated test to exercise retries.
    await submit.evaluate((button: HTMLButtonElement) => { button.hidden = false; });
    await expect(submit).toBeEnabled();
    await submit.click();
    await expect(host.getByRole("status")).toContainText("503");
    await submit.click();
    await expect(host.getByRole("status")).toContainText("Notes submitted");
    await expect(submit).toBeDisabled();
    await host.getByText("Clear", { exact: true }).click();
    await expect(host.getByRole("status")).toHaveText("Notes cleared.");
    await expect(host.getByText("Clear", { exact: true })).toBeHidden();
    await page.reload();
    await expect(submit).toBeHidden();
    await expect(submit).toBeDisabled();
    await expect(host.getByText("Clear", { exact: true })).toBeHidden();
    expect(requests).toEqual(["POST", "POST", "DELETE"]);
  });
}

test("the standalone script mounts once and unmounts without React", async ({ page }) => {
  await page.setContent("<main>Sample page</main>");
  await page.addScriptTag({ path: "packages/compozer/dist/standalone.global.js" });
  const host = page.locator("rehash-compozer");
  await page.evaluate(() => {
    const api = (window as any).RehashCompozer;
    (window as any).dispose = api.mountCompozer();
    api.autoMountCompozer();
  });
  await expect(host).toHaveCount(1);
  await page.evaluate(() => (window as any).dispose());
  await expect(host).toHaveCount(0);
  for (const file of ["standalone.js", "standalone.global.js"]) {
    const { sources } = JSON.parse(readFileSync(`packages/compozer/dist/${file}.map`, "utf8"));
    expect(sources.join(" ")).not.toMatch(/node_modules\/react(-dom)?\//);
  }
});

test("copy selected notes with element context without submitting them", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const requests: string[] = [];
  await page.route("**/__compozer/feedback", async (route) => {
    requests.push(route.request().method());
    await route.abort();
  });
  await page.goto("http://localhost:5300/cart?token=private#secret");
  const host = page.locator("rehash-compozer");
  const copy = host.getByRole("button", { name: "Copy for AI" });
  await expect(copy).toBeDisabled();
  await host.getByText("Inspect", { exact: true }).click();
  for (const [button, message] of [
    ["Like", "Add a tooltip"],
    ["Reply", "Change the reply icon"],
  ]) {
    await page.getByRole("button", { name: button, exact: true }).click();
    await host.getByRole("textbox", { name: "Feedback" }).fill(message);
    await host.getByText("Save note").click();
  }
  await page.reload();
  await copy.click();
  await expect(host.getByRole("status")).toContainText("Copied for AI");
  const allNotes = await page.evaluate(() => navigator.clipboard.readText());
  expect(allNotes).toContain("Add a tooltip");
  expect(allNotes).toContain("Change the reply icon");
  expect(allNotes).toContain("TwitterCard (react)");
  expect(allNotes).toContain("src/TwitterCard.tsx:");
  expect(allNotes).toContain("Route: /cart");
  expect(allNotes).not.toMatch(/token|private|secret/);
  await host.getByRole("button", { name: /Notes 2/ }).click();
  await host.getByRole("checkbox", { name: /Add a tooltip/ }).uncheck();
  const preview = host.getByLabel("Prompt preview");
  await expect(preview).toHaveValue(/Change the reply icon/);
  await expect(preview).not.toHaveValue(/Add a tooltip/);
  await copy.click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(await preview.inputValue());
  await expect(host.locator("#submit")).toBeHidden();
  await expect(host.locator("#submit")).toBeEnabled();
  expect(requests).toEqual([]);
});

test("clipboard denial selects the prompt for manual copying", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await page.goto("http://localhost:5302");
  const host = page.locator("rehash-compozer");
  await host.getByText("Inspect", { exact: true }).click();
  await page.getByRole("button", { name: "Increment" }).click();
  await host.getByRole("textbox", { name: "Feedback" }).fill("Rename to Plus");
  await host.getByText("Save note").click();
  await host.getByText("Copy for AI").click();
  await expect(host.getByRole("status")).toContainText("Clipboard unavailable");
  const preview = host.getByLabel("Prompt preview");
  await expect(preview).toBeFocused();
  await expect(preview).toHaveValue(/Rename to Plus/);
  expect(
    await preview.evaluate((el: HTMLTextAreaElement) => el.selectionEnd - el.selectionStart),
  ).toBe((await preview.inputValue()).length);
});

test("React owners select a per-note edit target and keep the clicked element as context", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const feedback: string[] = [];
  await page.route("**/__compozer/feedback", async (route) => {
    feedback.push(route.request().method());
    await route.abort();
  });
  await page.route("**/__compozer/open", (route) => route.fulfill({ json: {} }));
  await page.goto("http://localhost:5300/settings?token=private#tab");
  const host = page.locator("rehash-compozer");
  const direct = page.getByText("Direct", { exact: true });
  const nested = page.getByText("Via Section", { exact: true });
  const id = await direct.getAttribute("data-compozer-id");
  expect(id).toBeTruthy();
  expect(await nested.getAttribute("data-compozer-id")).toBe(id);
  const picker = host.getByRole("combobox", { name: "Note source" });
  const draft = host.getByRole("textbox", { name: "Feedback" });
  const save = host.getByRole("button", { name: "Save note" });
  const file = "src/CallSites.tsx";
  const location = (tag: string, path = file) => {
    const lines = readFileSync("examples/react-vite/" + path, "utf8").split("\n");
    const line = lines.findIndex((text) => text.includes(tag));
    expect(line).toBeGreaterThanOrEqual(0);
    return `${path}:${line + 1}:${lines[line].indexOf(tag) + 1}`;
  };
  const first = location('<TBPFlex label="Direct"');
  const wrapper = location('<TBPFlex label="Via Section"');
  const outer = location("<Section />");
  const pageOwner = location("<CallSites />", "src/App.tsx");
  await host.getByText("Inspect", { exact: true }).click();
  await direct.click();
  await expect(picker.locator("option")).toHaveText([
    "Definition · TBPFlex · " + location('<div className="shared-flex"'),
    "Call site · CallSites · " + first,
    "Call site · App · " + pageOwner,
  ]);
  await picker.selectOption("1");
  await draft.fill("Align the direct instance");
  await save.click();
  await nested.click();
  await expect(picker).toHaveValue("0");
  await expect(picker.locator("option")).toHaveText([
    "Definition · TBPFlex · " + location('<div className="shared-flex"'),
    "Call site · Section · " + wrapper,
    "Call site · CallSites · " + outer,
    "Call site · App · " + pageOwner,
  ]);
  await draft.fill("Only change this section");
  const highlight = host.locator("#highlight");
  const bounds = await highlight.boundingBox();
  await picker.selectOption("1");
  await expect(host.locator("#location")).toHaveText(wrapper);
  await expect(host.locator("#heading")).toContainText("Section");
  await picker.selectOption("2");
  await expect(draft).toHaveValue("Only change this section");
  expect(await highlight.boundingBox()).toEqual(bounds);
  const opened = page.waitForRequest("**/__compozer/open");
  await host.getByText("Open in editor").click();
  const source = (await opened).postDataJSON();
  expect(source.component).toBe("CallSites");
  expect(`${source.file}:${source.line}:${source.column}`).toBe(outer);
  await save.click();
  await page.reload();
  await host.getByRole("button", { name: "Notes 2" }).click();
  const rows = host.locator("#list code");
  await expect(rows).toHaveText(["<div> · CallSites · " + first, "<div> · CallSites · " + outer]);
  const prompt = await host.getByLabel("Prompt preview").inputValue();
  for (const text of [
    first,
    outer,
    "Component: CallSites (react)",
    "Scope: Edit this call site",
    "Route: /settings",
    "Element: <div>",
    'Visible text: "Via Section"',
    "Only change this section",
  ]) {
    expect(prompt).toContain(text);
  }
  expect(prompt).not.toContain(wrapper);
  expect(prompt).not.toContain("private");
  await host.getByText("Copy for AI", { exact: true }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(prompt);
  await expect(host.locator("#submit")).toBeHidden();
  await expect(host.locator("#submit")).toBeEnabled();
  expect(feedback).toEqual([]);
});

test("drag the toolbar away from a target and change the inspector theme", async ({ page }) => {
  await page.setViewportSize({ width: 980, height: 680 });
  await page.goto("http://localhost:5300");
  const host = page.locator("rehash-compozer");
  const bar = host.locator("#toolbar");
  const handle = host.getByRole("button", { name: "Move toolbar" });
  const settings = host.getByRole("button", { name: "Settings" });
  const menu = host.getByRole("region", { name: "Theme" });
  const original = (await bar.boundingBox())!;
  expect(original.x + original.width).toBeCloseTo(964, 0);
  expect(original.y + original.height).toBeCloseTo(664, 0);
  await settings.click();
  const popup = (await menu.boundingBox())!;
  expect(popup.y + popup.height).toBeLessThan(original.y);
  await menu.getByRole("button", { name: "Light" }).click();
  await expect(menu).toBeHidden();
  await expect(bar).toHaveCSS("background-color", "rgb(255, 255, 255)");

  const target = page.getByRole("button", { name: "Like", exact: true });
  await target.evaluate((node) => {
    document.body.append(node);
    Object.assign(node.style, { position: "fixed", right: "32px", bottom: "26px" });
  });
  await host.getByText("Inspect", { exact: true }).click();
  await handle.hover();
  await page.mouse.down();
  await page.mouse.move(36, 32, { steps: 8 });
  await page.mouse.up();
  const moved = (await bar.boundingBox())!;
  expect(moved.x).toBeLessThan(40);
  expect(moved.y).toBeLessThan(40);
  await settings.click();
  expect((await menu.boundingBox())!.y).toBeGreaterThan(moved.y + moved.height);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await target.click();
  await expect(host.locator("#panel")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await host.getByRole("textbox", { name: "Feedback" }).fill("Move this button");
  await host.getByText("Save note").click();
  await host.getByRole("button", { name: "Notes 1" }).click();
  await expect(host.getByLabel("Prompt preview")).toHaveValue(/Move this button/);
  await settings.click();
  await expect(host.locator("#notes")).toBeHidden();
  await menu.getByRole("button", { name: "Dark" }).click();
  await expect(bar).toHaveCSS("background-color", "rgb(15, 23, 42)");
  await handle.press("ArrowRight");
  expect((await bar.boundingBox())!.x).toBeGreaterThan(moved.x);
  await page.setViewportSize({ width: 340, height: 500 });
  await expect.poll(async () => {
    const rect = (await bar.boundingBox())!;
    return rect.x + rect.width;
  }).toBeLessThanOrEqual(340);
});

test("preview spacing, undo, and export the approved delta with the selected caller", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("http://localhost:5300/cart?private=1");
  const host = page.locator("rehash-compozer");
  const target = page.getByText("Via Section", { exact: true });
  const original = "padding: 8px !important; color: red;";
  await target.evaluate((element, css) => element.setAttribute("style", css), original);
  const editor = host.getByRole("tab", { name: "Editor" });
  const feedback = host.getByRole("tab", { name: "Feedback" });
  await host.getByText("Inspect", { exact: true }).click();
  await target.click();
  await editor.click();
  const increase = host.getByRole("button", { name: "Increase padding-left" });
  await increase.click();
  await expect(target).toHaveCSS("padding-left", "9px");
  await host.getByText("Reset", { exact: true }).click();
  await expect(target).toHaveAttribute("style", original);
  await increase.click();
  await page.keyboard.press("Escape");
  await expect(target).toHaveAttribute("style", original);
  await target.click();
  const draft = host.locator("#panel textarea");
  await draft.fill("Align this section");
  await editor.click();
  await host.getByLabel("padding-left", { exact: true }).fill("20");
  await expect(target).toHaveCSS("padding-left", "20px");
  await host.getByLabel("margin-top", { exact: true }).fill("-3");
  await expect(target).toHaveCSS("margin-top", "-3px");
  await host.getByLabel("Note source").selectOption("2");
  await feedback.click();
  await expect(host.locator("#panel textarea")).toHaveValue("Align this section");
  await host.getByRole("button", { name: "Save changes" }).click();
  await expect(target).toHaveAttribute("style", original);
  await page.reload();
  await host.getByRole("button", { name: "Notes 1" }).click();
  const download = page.waitForEvent("download");
  await host.getByText("Download JSON").click();
  const records = JSON.parse(readFileSync(await (await download).path(), "utf8"));
  expect(records[0]).toMatchObject({ source: { component: "CallSites" }, sourceKind: "call-site", route: "/cart" });
  expect(records[0].styleChanges).toEqual({
    "padding-left": { before: "8px", after: "20px" },
    "margin-top": { before: "0px", after: "-3px" },
  });
  await host.getByText("Copy for AI", { exact: true }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain(JSON.stringify(records[0].styleChanges, null, 2));
});

test("Shift-click toggles instances and saves one shared note with individual sources", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("http://localhost:5300/cart?token=hidden");
  const host = page.locator("rehash-compozer");
  const direct = page.getByText("Direct", { exact: true });
  const nested = page.getByText("Via Section", { exact: true });
  await host.getByText("Inspect", { exact: true }).click();
  await direct.click({ modifiers: ["Shift"] });
  await host.getByLabel("Source for element 1").selectOption("1");
  await host.locator("#panel textarea").fill("Align both cards");
  await nested.click({ modifiers: ["Shift"] });
  await expect(host.locator(".selected-item")).toHaveCount(2);
  await nested.click({ modifiers: ["Shift"] });
  await expect(host.locator(".selected-item")).toHaveCount(1);
  await nested.click({ modifiers: ["Shift"] });
  await host.getByLabel("Source for element 2").selectOption("2");
  await expect(host.getByLabel("Source for element 1")).toHaveValue("1");
  await host.getByText("Save note", { exact: true }).click();
  await expect(host.locator(".selected-item")).toHaveCount(0);
  await page.reload();
  await host.getByRole("button", { name: "Notes 1" }).click();
  const preview = await host.getByLabel("Prompt preview").inputValue();
  expect(preview).toContain('Visible text: "Direct"');
  expect(preview).toContain('Visible text: "Via Section"');
  expect(preview.match(/Align both cards/g)).toHaveLength(1);
  expect(preview.match(/Component: CallSites/g)).toHaveLength(2);
  expect(preview).not.toContain("token=hidden");
  await host.getByText("Copy for AI", { exact: true }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(preview);
});

test("Shift-drag previews partial intersections in reverse and skips ancestor wrappers", async ({ page }) => {
  await page.goto("http://localhost:5300/");
  const host = page.locator("rehash-compozer");
  await host.getByText("Inspect", { exact: true }).click();
  const [a, b] = await page.locator(".shared-flex").evaluateAll((nodes) => nodes.map(n => n.getBoundingClientRect().toJSON()));
  await page.keyboard.down("Shift");
  await page.mouse.move(b.left + 5, b.bottom - 4);
  await page.mouse.down();
  await page.mouse.move(a.right - 5, a.top + 4, { steps: 6 });
  await expect(host.locator(".selection-area")).toContainText("2 selected");
  await page.mouse.up();
  await page.keyboard.up("Shift");
  await expect(host.locator(".selection-area")).toHaveCount(0);
  await expect(host.locator("#members > div")).toHaveCount(2);
  await host.getByRole("button", { name: "Remove element 1" }).click();
  await expect(host.locator("#members")).toContainText("Via Section");
  await page.keyboard.press("Escape");
  await expect(host.locator(".selected-item")).toHaveCount(0);
  await expect(host.locator("#panel")).toBeHidden();
});

test("extend a normal selection behind the panel, preserving the draft and JSON context", async ({ page }) => {
  await page.goto("http://localhost:5300/cart?token=hidden");
  const host = page.locator("rehash-compozer");
  await host.getByText("Inspect", { exact: true }).click();
  await page.getByText("Direct", { exact: true }).click();
  await host.locator("#panel textarea").fill("Keep aligned");
  const panel = (await host.locator("#panel").boundingBox())!;
  const nested = page.getByText("Via Section", { exact: true });
  await nested.evaluate((node, rect) => {
    Object.assign(node.style, { position: "fixed", left: rect.x + 10 + "px", top: rect.y + 10 + "px", zIndex: 1 });
  }, panel);
  await page.keyboard.down("Shift");
  await page.mouse.click(panel.x + 20, panel.y + 20);
  await page.keyboard.up("Shift");
  await expect(host.locator("#members > div")).toHaveCount(2);
  await expect(host.locator("#panel textarea")).toHaveValue("Keep aligned");
  await host.getByText("Save note", { exact: true }).click();
  await host.getByRole("button", { name: "Notes 1" }).click();
  const download = page.waitForEvent("download");
  await host.getByText("Download JSON").click();
  const records = JSON.parse(readFileSync(await (await download).path(), "utf8"));
  expect(records).toHaveLength(1);
  expect(records[0]).toMatchObject({
    message: "Keep aligned", route: "/cart", element: { text: "Direct" },
    additionalTargets: [{ element: { text: "Via Section" } }],
  });
});

test("resize the feedback panel from the bottom right without losing draft or selection", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.goto("http://localhost:5300/");
  const host = page.locator("rehash-compozer");
  const panel = host.locator("#panel");
  const grip = host.getByRole("button", { name: "Resize panel" });
  const draft = panel.locator("textarea");
  const bounds = async () => (await panel.boundingBox())!;
  async function drag(dx: number, dy: number) {
    const rect = (await grip.boundingBox())!;
    await page.mouse.move(rect.x + 10, rect.y + 10);
    await page.mouse.down();
    await page.mouse.move(rect.x + 10 + dx, rect.y + 10 + dy, { steps: 6 });
    await page.mouse.up();
  }
  await host.getByText("Inspect", { exact: true }).click();
  await page.getByRole("heading", { level: 1 }).click();
  await draft.fill("Keep this draft");
  const before = await bounds();
  const height = (await draft.boundingBox())!.height;
  await drag(80, 64);
  expect((await bounds()).width).toBeCloseTo(before.width + 80, 0);
  expect((await bounds()).height).toBeCloseTo(before.height + 64, 0);
  expect((await draft.boundingBox())!.height).toBeGreaterThan(height);
  await host.getByRole("tab", { name: "Editor" }).click();
  await drag(-60, -40);
  expect((await bounds()).width).toBeCloseTo(before.width + 20, 0);
  await expect(grip).toBeInViewport();
  await expect(host.getByRole("button", { name: "Save note" })).toBeInViewport();
  await host.getByRole("tab", { name: "Feedback" }).click();
  await expect(draft).toHaveValue("Keep this draft");
  await page.getByText("Via Section", { exact: true }).click({ modifiers: ["Shift"] });
  await expect(host.locator("#members > div")).toHaveCount(2);
  await grip.press("ArrowLeft");
  expect((await bounds()).width).toBeCloseTo(before.width + 4, 0);
  await grip.dblclick();
  expect((await bounds()).width).toBeCloseTo(before.width, 0);
  await expect(draft).toHaveValue("Keep this draft");
  await page.setViewportSize({ width: 340, height: 420 });
  await expect(grip).toBeInViewport();
});
