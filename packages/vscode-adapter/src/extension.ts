import * as vscode from "vscode";
import {
  createAgentPrompt,
  createBatchAgentPrompt,
  dispatchToConfiguredAgent,
  openSource,
} from "./agent-adapter";
import { LocalAdapterServer } from "./server";
import type {
  AdapterClearEnvelope,
  AdapterEnvelope,
  AgentRequest,
  CompozerAdapterApi,
} from "./types";
import { VscodeCopilotAdapter } from "./vscode-copilot-adapter";

const TOKEN_SECRET = "compozer.adapter.token";

export function activate(context: vscode.ExtensionContext): CompozerAdapterApi {
  const output = vscode.window.createOutputChannel("Rehash Compozer");
  const queue: AgentRequest[] = [];
  const emitter = new vscode.EventEmitter<AgentRequest>();
  const copilotAdapter = new VscodeCopilotAdapter();
  let server: LocalAdapterServer | undefined;
  let latestFeedbackFile = ".compozer/feedback.json";
  let latestProject = "unknown-project";

  const clearQueue = () => {
    const cleared = queue.length;
    queue.splice(0, queue.length);
    output.appendLine(`Cleared ${cleared} queued feedback item(s).`);
  };

  const safeFeedbackFile = (value: string): string | undefined => {
    const normalized = value.replaceAll("\\", "/");
    const parts = normalized.split("/");
    if (!normalized || normalized.startsWith("/") || parts.includes("..")) return undefined;
    return normalized;
  };

  const clearWorkspaceFeedbackFile = async (feedbackFile: string, project: string) => {
    const relativeFile = safeFeedbackFile(feedbackFile);
    const folder = vscode.workspace.workspaceFolders?.[0];
    if (!relativeFile || !folder) return false;
    const uri = vscode.Uri.joinPath(folder.uri, ...relativeFile.split("/"));
    const directory = vscode.Uri.joinPath(
      folder.uri,
      ...relativeFile.split("/").slice(0, -1),
    );
    const store = {
      version: 1,
      project,
      updatedAt: new Date().toISOString(),
      feedbacks: [],
    };
    await vscode.workspace.fs.createDirectory(directory);
    await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(`${JSON.stringify(store, null, 2)}\n`));
    return true;
  };

  const showQueue = async () => {
    const content = queue.length
      ? queue.map((request, index) => `# Feedback ${index + 1}\n\n${request.prompt}`).join("\n\n---\n\n")
      : "# Rehash Compozer feedback queue\n\nNo feedback has been received in this VS Code session.";
    const document = await vscode.workspace.openTextDocument({ language: "markdown", content });
    await vscode.window.showTextDocument(document, { preview: true });
  };

  const acceptFeedback = async (envelope: AdapterEnvelope) => {
    const project = envelope.project || "unknown-project";
    const feedbackFile = safeFeedbackFile(envelope.feedbackFile ?? "") ?? ".compozer/feedback.json";
    latestFeedbackFile = feedbackFile;
    latestProject = project;
    let dispatched = 0;
    const received: AgentRequest[] = [];

    for (const feedback of envelope.feedbacks) {
      const request: AgentRequest = {
        id: feedback.id,
        project,
        prompt: createAgentPrompt(project, feedback),
        feedback,
        receivedAt: new Date().toISOString(),
      };
      queue.push(request);
      received.push(request);
      emitter.fire(request);
      output.appendLine(`[${request.receivedAt}] ${feedback.source.file}:${feedback.source.line} — ${feedback.message}`);
      if (envelope.action !== "queue" && (await dispatchToConfiguredAgent(request))) dispatched += 1;
    }

    let generated = dispatched > 0;
    let provider = dispatched > 0 ? "configured-command" : undefined;
    let generationError: string | undefined;
    if (envelope.action !== "queue" && dispatched === 0) {
      try {
        const result = await copilotAdapter.generate({
          project,
          feedbackFile,
          requests: received,
          prompt: createBatchAgentPrompt(project, feedbackFile, received),
        });
        generated = result.submitted;
        provider = result.provider;
      } catch (error) {
        generationError = error instanceof Error ? error.message : String(error);
        output.appendLine(`Copilot generation failed: ${generationError}`);
        void vscode.window.showErrorMessage(
          `Rehash Compozer could not open Copilot Chat: ${generationError}`,
        );
      }
    }

    if (generated) {
      vscode.window.setStatusBarMessage(
        provider === "vscode-copilot"
          ? `$(sparkle) Rehash Compozer sent ${envelope.feedbacks.length} item(s) to Copilot Chat`
          : `$(sparkle) Rehash Compozer sent ${envelope.feedbacks.length} item(s) to ${provider}`,
        5_000,
      );
    } else {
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
    }
    return {
      queued: envelope.feedbacks.length,
      dispatched,
      generated,
      provider,
      error: generationError,
    };
  };

  const acceptClear = async (envelope: AdapterClearEnvelope) => {
    latestFeedbackFile = safeFeedbackFile(envelope.feedbackFile ?? "") ?? latestFeedbackFile;
    latestProject = envelope.project || latestProject;
    const cleared = queue.length;
    clearQueue();
    return { cleared };
  };

  const start = async () => {
    if (server) return;
    const port = vscode.workspace.getConfiguration("compozer.adapter").get<number>("port", 47321);
    const nextServer = new LocalAdapterServer({
      port,
      token: async () => context.secrets.get(TOKEN_SECRET),
      onFeedback: acceptFeedback,
      onClear: acceptClear,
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
    vscode.commands.registerCommand("compozer.clearFeedback", async () => {
      const confirmation = await vscode.window.showWarningMessage(
        "Clear the Rehash Compozer queue and feedback file?",
        { modal: true },
        "Clear Feedback",
      );
      if (confirmation !== "Clear Feedback") return;
      clearQueue();
      const fileCleared = await clearWorkspaceFeedbackFile(latestFeedbackFile, latestProject);
      vscode.window.showInformationMessage(
        fileCleared
          ? "Rehash Compozer feedback was cleared."
          : "The adapter queue was cleared; no workspace feedback file was found.",
      );
    }),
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
    clearQueue,
  };
}

export function deactivate(): void {}
