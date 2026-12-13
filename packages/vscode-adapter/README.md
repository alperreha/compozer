# Compozer VS Code Adapter

This desktop extension listens only on `127.0.0.1`, receives feedback from the Compozer Vite
plugin, and starts a new VS Code Copilot Chat agent conversation for each submitted batch.

## Run in an Extension Development Host

1. Run `pnpm install` and `pnpm build` at the repository root.
2. Open this repository in VS Code.
3. Press `F5` and choose **Run Compozer VS Code Adapter**.
4. Make sure **GitHub Copilot Chat** is installed and signed in in the Extension Development Host.
5. The example React project opens automatically; start its Vite server in a terminal.

The receiver URL is `http://127.0.0.1:47321/compozer/feedback`.

Configure the Vite plugin:

```ts
compozer({
  project: "my-react-app",
  adapter: {
    url: "http://127.0.0.1:47321/compozer/feedback",
    token: process.env.COMPOZER_ADAPTER_TOKEN,
  },
})
```

The toolbar hides **Submit** in this release. Saving and copying notes stay local to the
browser. When an API client posts a batch to `/__compozer/feedback`, Vite first writes
`.compozer/feedback.json`. It then sends a `generate` envelope to this extension. The extension:

1. Keeps each item in its in-memory queue.
2. Starts a fresh Copilot Chat conversation in agent mode.
3. Submits one batch prompt that tells Copilot to read `.compozer/feedback.json` and the referenced
   source files.

The browser's **Clear** action resets local storage, rewrites the JSON store with an empty
`feedbacks` array, and clears the adapter queue. The same queue/file operation is available from the
**Compozer: Clear Feedback** command.

Run **Compozer: Set Adapter Token** in VS Code and export the same token before starting Vite. The
token is held in VS Code `SecretStorage`, not settings JSON.

Copilot is the default editor adapter. These settings control its behavior:

```json
{
  "compozer.adapter.copilot.autoSubmit": true,
  "compozer.adapter.copilot.newConversation": true,
  "compozer.adapter.copilot.mode": "agent"
}
```

To integrate another AI editor extension later, set `compozer.adapter.agentCommand` to a registered
VS Code command that accepts:

```ts
{
  prompt: string;
  feedback: CompozerFeedback;
  project: string;
}
```

The provider boundary is the `AiEditorAdapter` interface. A future Cursor adapter can implement the
same `generate()` contract without changing the Vite or browser protocol.

The Copilot integration uses VS Code's built-in `workbench.action.chat.newChat` and
`workbench.action.chat.open` commands because the stable extension API does not expose a public
object for creating and submitting another extension's chat conversation.
