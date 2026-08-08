import * as vscode from "vscode";
import { createAgentPrompt, dispatchToConfiguredAgent, openSource } from "./agent-adapter";
import { LocalAdapterServer } from "./server";
import type { AdapterEnvelope, AgentRequest, CompozerAdapterApi } from "./types";

const TOKEN_SECRET = "compozer.adapter.token";

export function activate(context: vscode.ExtensionContext): CompozerAdapterApi {
  const output = vscode.window.createOutputChannel("Rehash Compozer");
  const queue: AgentRequest[] = [];
  const emitter = new vscode.EventEmitter<AgentRequest>();
  let server: LocalAdapterServer | undefined;

  const showQueue = async () => {
    const content = queue.length
      ? queue.map((request, index) => `# Feedback ${index + 1}\n\n${request.prompt}`).join("\n\n---\n\n")
      : "# Rehash Compozer feedback queue\n\nNo feedback has been received in this VS Code session.";
    const document = await vscode.workspace.openTextDocument({ language: "markdown", content });
    await vscode.window.showTextDocument(document, { preview: true });
  };

  const acceptFeedback = async (envelope: AdapterEnvelope) => {
    const project = envelope.project || "unknown-project";
    let dispatched = 0;

    for (const feedback of envelope.feedbacks) {
      const request: AgentRequest = {
        id: feedback.id,
        project,
        prompt: createAgentPrompt(project, feedback),
        feedback,
        receivedAt: new Date().toISOString(),
      };
      queue.push(request);
      emitter.fire(request);
      output.appendLine(`[${request.receivedAt}] ${feedback.source.file}:${feedback.source.line} — ${feedback.message}`);
      if (await dispatchToConfiguredAgent(request)) dispatched += 1;
    }

    output.show(true);
    void vscode.window
      .showInformationMessage(
        `Rehash Compozer received ${envelope.feedbacks.length} feedback item(s).`,
        "Open Queue",
        "Open Source",
      )
      .then(async (action) => {
        if (action === "Open Queue") await showQueue();
        if (action === "Open Source") await openSource(envelope.feedbacks[0]);
      });
    return { queued: envelope.feedbacks.length, dispatched };
  };

  const start = async () => {
    if (server) return;
    const port = vscode.workspace.getConfiguration("compozer.adapter").get<number>("port", 47321);
    const nextServer = new LocalAdapterServer({
      port,
      token: async () => context.secrets.get(TOKEN_SECRET),
      onFeedback: acceptFeedback,
    });
    await nextServer.start();
    server = nextServer;
    output.appendLine(`Listening on http://127.0.0.1:${port}/compozer/feedback`);
    vscode.window.setStatusBarMessage(`$(radio-tower) Rehash Compozer :${port}`, 4_000);
  };

  const stop = async () => {
    await server?.stop();
    server = undefined;
    output.appendLine("Local adapter stopped.");
  };

  context.subscriptions.push(
    output,
    emitter,
    vscode.commands.registerCommand("compozer.startAdapter", start),
    vscode.commands.registerCommand("compozer.stopAdapter", stop),
    vscode.commands.registerCommand("compozer.showFeedbackQueue", showQueue),
    vscode.commands.registerCommand("compozer.openLatestSource", async () => {
      const latest = queue.at(-1);
      if (!latest) return vscode.window.showInformationMessage("Rehash Compozer feedback queue is empty.");
      await openSource(latest.feedback);
    }),
    vscode.commands.registerCommand("compozer.setAdapterToken", async () => {
      const token = await vscode.window.showInputBox({
        title: "Rehash Compozer adapter token",
        prompt: "The same token must be configured in the Vite plugin.",
        password: true,
        ignoreFocusOut: true,
      });
      if (token === undefined) return;
      if (token) await context.secrets.store(TOKEN_SECRET, token);
      else await context.secrets.delete(TOKEN_SECRET);
      vscode.window.showInformationMessage(token ? "Rehash Compozer adapter token saved." : "Rehash Compozer adapter token removed.");
    }),
    { dispose: () => void stop() },
  );

  if (vscode.workspace.getConfiguration("compozer.adapter").get<boolean>("autoStart", true)) {
    void start().catch((error) => {
      output.appendLine(`Could not start adapter: ${error instanceof Error ? error.message : String(error)}`);
      vscode.window.showErrorMessage("Rehash Compozer adapter could not start. See its output channel.");
    });
  }

  return {
    onDidReceiveFeedback: emitter.event,
    getQueue: () => queue,
  };
}

export function deactivate(): void {}
