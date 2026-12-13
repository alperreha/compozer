// Run from the repository root after pnpm install and pnpm build.
// Requires Playwright Chromium and FFmpeg with libx264.
import assert from "node:assert/strict";
import { soundtrack } from "./sound.mjs";
import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { cp, copyFile, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { chromium } from "@playwright/test";
import { compozer } from "../packages/compozer/dist/vite.js";

const media = import.meta.dirname;
const example = resolve(media, "../examples/react-vite");
const fromExample = createRequire(join(example, "package.json"));
const { createServer } = await import(fromExample.resolve("vite"));
const react = fromExample("@vitejs/plugin-react");
const root = await mkdtemp(join(example, "recording-"));
const preview = process.argv.includes("--preview");
const output = join(media, "compozer-demo.mp4");
const local = join(media, "node_modules/encoder/node_modules/@ffmpeg-installer", process.platform + "-" + process.arch, "ffmpeg");
const ffmpeg = process.env.FFMPEG || (existsSync(local) ? local : "ffmpeg");
const frames = 300;
const rate = 30;
const note = "Move this a little to the right.";
let server, browser, encoder;

try {
  await cp(join(media, "demo"), root, { recursive: true });
  await copyFile(resolve(media, "../website/static/img/mark.svg"), join(root, "mark.svg"));
  await copyFile(resolve(media, "../website/node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2"), join(root, "geist.woff2"));
  server = await createServer({
    root, configFile: false, logLevel: "error",
    plugins: [compozer({ project: "feed" }), react()],
    server: { host: "127.0.0.1", port: 5173, watch: null },
    cacheDir: join(root, "node_modules/.vite"),
  });
  await server.listen();
  browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1120, height: 800 }, deviceScaleFactor: 1.5,
    permissions: ["clipboard-read", "clipboard-write"],
  });
  page.setDefaultTimeout(5000);
  page.on("pageerror", (error) => console.error(error));
  await page.goto(server.resolvedUrls.local[0], { waitUntil: "networkidle" });
  const host = page.locator("rehash-compozer");
  await host.locator("#toggle").waitFor();
  await page.locator("#post[data-compozer-id]").waitFor();
  const cdp = await page.context().newCDPSession(page);

  // Reposition and enlarge the actual inspector controls for the recording.
  await page.evaluate(async () => {
    await document.fonts.ready;
    const shadow = document.querySelector("rehash-compozer").shadowRoot;
    const style = document.createElement("style");
    style.textContent = `
      :host {font: 17px/1.4 Geist,sans-serif !important}
      #toolbar, #panel, #toast { background:#17192e; border:1px solid #383953; box-shadow:0 12px 38px -10px #1b195961 }
      #toolbar {width:max-content;flex-wrap:nowrap;right:auto; bottom:auto;top:643px; left:50%; transform:translateX(-50%); border-radius:34px; padding:8px; gap:6px}
      #toolbar button {font-size:19px; padding:10px 17px; border-radius:28px}
      #panel:not([hidden]) ~ #toast {display:none}
      #count {color:white; background:#393e5d; padding:1px 8px}
      #review:has(#count[data-saved]) #count {background:#5655fa}
      button.primary {background:#504af6}
      button.primary:hover:not(:disabled) {background:#6863ff}
      #toggle[aria-pressed=true]::before {background:#8c95ff;box-shadow:0 0 0 4px #8884ff33}
      #toast {font:530 18px Geist; color:#343971; background:none; box-shadow:none; border:0; padding:0; bottom:42px}
      #tip {font:550 14px/18px ui-monospace,monospace; background:#4144ed}
      #highlight {box-shadow:inset 0 0 0 2px #4144ed;background:#4444ff17}
      #panel {width:435px; border-radius:17px; padding:17px 19px}
      #heading {font-size:20px}
      #location {color:#b1b6ff;font-size:16px}
      #panel textarea {min-height:76px;height:76px;margin:12px 0;resize:none;font-size:20px;line-height:1.3; background:#0d1020; outline:none; border:1px solid #9695ff; caret-color:#acaaff;caret-animation:manual; border-radius:9px}
      #actions button {font-size:16px;padding:9px 13px}
    `;
    shadow.append(style);
    window.scene = (frame, x, y, click, stage, fade) => {
      const el = (id) => document.getElementById(id);
      const part = (id) => shadow.getElementById(id);
      const mix = (start, end) => {
        const n = Math.max(0, Math.min(1, (frame - start) / (end - start)));
        return n*n*(3 - 2*n);
      };
      const cursor = el("cursor");
      cursor.style.transform = "translate(" + x + "px," + y + "px)";
      cursor.style.opacity = 1 - mix(230, 244);
      const circle = cursor.firstElementChild;
      const age = (frame - click) / 13;
      circle.style.opacity = Math.max(0,1-age);
      circle.style.transform = "scale(" + (0.2 + 0.88 * Math.min(1, age)) + ")";
      cursor.lastElementChild.style.transform = "scale(" + (1 - .23 * Math.max(0, 1 - Math.abs(frame - click) / 5)) + ")";
      const title = document.querySelector("h1");
      title.innerHTML = [
        "Pick an <em>element.</em>",
        "Leave a <em>note.</em>",
        "Copy <em>for AI.</em>",
        "Paste with <em>context.</em>"
      ][stage];
      title.style.opacity = 1 - Math.abs(fade);
      title.style.transform = "translateY(" + fade * 19 + "px)";
      const writing = mix(54,66) - mix(147,158);
      document.querySelector(".chat").style.opacity = 1 - writing * .48;
      part("toolbar").style.top = (643 + writing * 20) + "px";
      part("toolbar").style.opacity = part("panel").hidden ? (1 - mix(237,251)) : 0;
      if (!part("panel").hidden) {
        const progress = mix(54,61);
        part("panel").style.opacity = progress;
        part("panel").style.transform = "translateY(" + ((progress-1)*9) + "px)";
      }
      if (frame >= 147) {
        part("count").dataset.saved = "";
        const n = mix(147,154) - mix(154,163);
        part("review").style.transform = "scale(" + (1 + .13*n) + ")";
        part("review").style.backgroundColor = "rgba(128,125,255," + .32*n + ")";
      }
      const key = document.querySelector("kbd");
      const press = mix(217,224) - mix(229,235);
      key.style.transform = "scale(" + (1 + .18*press) + ")";
      key.style.backgroundColor = "rgba(95,94,254," + press + ")";
      key.style.color = frame >= 220 ? "white" : "";
      key.style.opacity = 1 - mix(230,236);
      if (frame >= 237) {
        const p = mix(237,246);
        el("prompt").style.opacity = 1-p;
        el("rendered").hidden = false;
        el("rendered").style.opacity = p;
        el("rendered").style.transform = "translateY(" + (10*(1-p)) + "px)";
        el("mode").textContent = "Prompt preview";
        el("mode").style.opacity = p;
      }
      // Keep the notification on the recorded timeline even on slower machines.
      if (frame >= 147 && frame <= 240) part("toast").hidden = false;
      part("toast").style.opacity = 1-mix(227,240);
      el("install").style.opacity = mix(247,260);
      el("install").style.transform = "translateY(" + (14*(1-mix(247,260))) + "px)";
    };
  });

  const clicks = [16,54,147,184,217];
  const keys = Array.from(note, (_,i) => 76 + Math.ceil((i+1)*50/note.length));
  if (!preview) {
    const sound = join(root, "sound.f32");
    await writeFile(sound, soundtrack(frames, rate, clicks, keys));
    encoder = spawn(ffmpeg, ["-loglevel","error","-y","-f","image2pipe","-framerate",String(rate),
      "-i","pipe:0","-f","f32le","-ar","48000","-ac","1","-i",sound,
      "-c:a","aac","-b:a","128k","-ac","2","-c:v","libx264","-preset","medium","-crf","15","-pix_fmt","yuv420p",
      "-vf","scale=out_color_matrix=bt709:out_range=tv","-colorspace","bt709","-color_primaries","bt709",
      "-color_trc","bt709","-movflags","+faststart",output], {stdio:["pipe","inherit","inherit"]});
  }
  const exit = encoder && once(encoder, "exit");
  const center = async (target, fx=.5, fy=.5) => {
    const rect = await target.boundingBox();
    assert.ok(rect, "Expected a visible target");
    return [rect.x + fx*rect.width, rect.y + fy*rect.height];
  };
  // Curved mouse paths between measured live DOM targets.
  const moves = new Map([
    [0,   [14, () => center(host.locator("#toggle"), .61,.57), 22]],
    [20,  [42, () => center(page.locator("#post"), .68,.62), -37]],
    [62,  [76, () => center(host.locator("#panel textarea"), .78,.70), 18]],
    [127, [143, () => center(host.locator("#save"), .66,.56), -8]],
    [157, [178, () => center(host.locator("#copy"), .63,.53), 14]],
    [190, [213, () => center(page.locator("#prompt"), .56,.55), -43]],
    [225, [245, async () => [1000,569], 24]],
  ]);
  let x=460,y=750, startX,startY,endX,endY,bend,from,to,lastClick=-30;

  const changes = [54,147,193];
  const sample = [0,36,48,90,126,146,160,181,189,221,232,275];
  let copied="";
  for (let f=0; f<frames; f++) {
    if (moves.has(f)) {
      const [end, target, arc] = moves.get(f);
      [startX,startY,from,to,bend] = [x,y,f,end,arc];
      [endX,endY] = await target();
    }
    if (f<=to) {
      const t = (f-from)/(to-from);
      const p = t*t*(3-2*t);
      x = startX + (endX-startX)*p + bend*Math.sin(p*Math.PI);
      y = startY + (endY-startY)*p + bend*.6*Math.sin(p*Math.PI);
      await page.mouse.move(x,y);
    }
    if (clicks.includes(f)) {
      lastClick=f;
      await page.mouse.click(x,y);
      if (f===54) {
        await host.locator("#panel textarea").waitFor();
        assert.equal(await host.locator("#heading").textContent(), "Feedback · TweetCard");
      }
      if (f===147) assert.equal(await host.locator("#count").innerText(), "1");
      if (f===184) {
        await host.getByText("Copied for AI. Paste into your chat.").waitFor();
        copied=await page.evaluate(()=>navigator.clipboard.readText());
        assert.ok(copied.includes(note) && copied.includes("src/TweetCard.tsx:") && copied.includes("This is amazing!"));
        console.log(copied.slice(copied.indexOf("- Source:")));
        await page.keyboard.press("Escape");
      }
    }
    if (keys.includes(f)) await page.keyboard.insertText(note[keys.indexOf(f)]);
    if (f===225) {
      await cdp.send("Input.dispatchKeyEvent", {type:"keyDown", key:"v",code:"KeyV",commands:["Paste"]});
      await cdp.send("Input.dispatchKeyEvent", {type:"keyUp", key:"v",code:"KeyV"});
      assert.equal(await page.locator("#prompt").inputValue(),copied);
      assert.equal(await page.locator("#request").textContent(),note);
    }
    const stage = changes.filter(n=>f>=n+5).length;
    const delta = changes.map(n=>f-n-5).find(d=>Math.abs(d)<6);
    const fade = delta===undefined ? 0 : delta<0 ? -(1+delta/6) : 1-delta/6;
    await page.evaluate(args=>window.scene(...args),[f,x,y,lastClick,stage,fade]);
    if (preview && !sample.includes(f)) continue;
    if (preview || f===48) {
      await page.screenshot({caret:"initial",path:preview ? join(media,"frame-"+f+".jpg") : join(media,"compozer-cover.jpg"), quality:96});
    }
    if (encoder) {
      const data = await page.screenshot({ type: "png", scale: "device", caret: "initial" });
      if (!encoder.stdin.write(data)) await once(encoder.stdin,"drain");
    }
    if (f%60===0) console.log("Frame",f);
  }
  if (encoder) {
    encoder.stdin.end();
    assert.equal((await exit)[0],0);
    console.log(output);
  }
} finally {
  if (encoder && !encoder.stdin.writableEnded) encoder.stdin.end();
  await browser?.close();
  await server?.close();
  await rm(root, { recursive: true, force: true });
}
