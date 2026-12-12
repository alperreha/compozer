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
        /data-compozer-id|__compozer|rehash-compozer/,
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
    await page.reload();
    const submit = host.getByText("Submit", { exact: true });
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
    await expect(host.getByText("Submit", { exact: true })).toBeDisabled();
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
  await expect(host.getByText("Submit", { exact: true })).toBeEnabled();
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
