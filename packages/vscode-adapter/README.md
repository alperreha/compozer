# Rehash Compozer VS Code Adapter

This desktop extension boilerplate listens only on `127.0.0.1` and receives feedback forwarded by
the Rehash Compozer Vite plugin.

## Run in an Extension Development Host

1. Run `pnpm install` and `pnpm build` at the repository root.
2. Open this repository in VS Code.
3. Press `F5` and choose **Run Rehash Compozer VS Code Adapter**.
4. In the new Extension Development Host, open the React project folder.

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

Run **Rehash Compozer: Set Adapter Token** in VS Code and export the same token before starting Vite. The
token is held in VS Code `SecretStorage`, not settings JSON.

Without an `agentCommand`, feedback stays in the extension queue and can be opened as a ready-made
agent prompt. To integrate an AI extension, set `compozer.adapter.agentCommand` to a registered
VS Code command that accepts:

```ts
{
  prompt: string;
  feedback: CompozerFeedback;
  project: string;
}
```

For a provider-independent production integration, expose the queue through an MCP server or add a
VS Code Language Model Tool. A direct Language Model API call can generate a response but does not
automatically provide a full coding-agent edit/verification loop.
