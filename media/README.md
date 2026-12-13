# Compozer demo for X

Use the [published video](../website/static/demo/compozer.mp4) and [caption](./post.txt)
to share the demo. The [animated preview](../website/static/demo/compozer.gif) is used in the README.

## Record another take

Run these commands from the repository root with Node.js 22, pnpm, and an FFmpeg build that includes libx264 and AAC.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm exec playwright install chromium
node media/record.mjs
```

To use an alternative encoder binary, set the `FFMPEG` environment variable to its path.
On Apple Silicon you can install the local encoder used for this recording with
`npm install --prefix media/node_modules/encoder --ignore-scripts @ffmpeg-installer/darwin-arm64@4.1.5`.
Run `node media/record.mjs --preview` to inspect selected frames without encoding.

The recorder starts an isolated React + Vite project using the workspace package. Playwright selects the tweet, saves a note, clicks Copy for AI, pastes into a local text box, and checks that the pasted Markdown matches the clipboard. The chat is a demo interface. It displays a condensed preview of the pasted text and makes no AI requests.

The recording uses larger toolbar controls, an animated pointer, step headings, and synthesized sounds.
These changes apply only to this recording. Each run replaces the local `media/compozer-demo.mp4`
and `media/compozer-cover.jpg`. Git ignores these renders and the `media/frame-*.jpg` previews.
To update the published video, review the recording and copy it to `website/static/demo/compozer.mp4`.
