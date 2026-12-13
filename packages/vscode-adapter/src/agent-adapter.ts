import * as vscode from "vscode";
import type { CompozerFeedback } from "@alperreha/compozer";
import type { AgentRequest } from "./types";

export function createAgentPrompt(project: string, feedback: CompozerFeedback): string {
  const { source, element, page } = feedback;
  return [
    "You are working on a frontend codebase. Implement and verify the following UI feedback.",
    "",
    `Project: ${project}`,
    `Feedback ID: ${feedback.id}`,
    `User feedback: ${feedback.message}`,
    `Source: ${source.file}:${source.line}:${source.column}`,
    `Component: ${source.component}`,
    ...(feedback.sourceKind === "call-site"
      ? ["Scope: Edit this call site. Keep other uses of the shared component unchanged."]
      : []),
    `Source framework: ${source.framework ?? "unknown"}`,
    `DOM element: <${element.tag}>`,
    `DOM selector: ${element.selector}`,
    `Visible text: ${element.text || "(empty)"}`,
    `Page: ${page.url}`,
    "",
    "Instructions:",
    `1. Inspect ${source.file} around line ${source.line}.`,
    "2. Identify the root cause; do not rely only on the DOM snapshot.",
    "3. Implement the smallest maintainable change that addresses the feedback.",
    "4. Run the relevant typecheck, tests, and build.",
    "5. Report changed files and verification results, referencing the feedback ID.",
  ].join("\n");
}

export function createBatchAgentPrompt(
  project: string,
  feedbackFile: string,
  requests: readonly AgentRequest[],
): string {
  const summaries = requests.flatMap((request, index) => [
    `## Feedback ${index + 1}`,
    request.prompt,
  ]);
  return [
    "Open the feedback file and implement the newly submitted UI feedback in this workspace.",
    "",
    `Project: ${project}`,
    `Feedback file: ${feedbackFile}`,
    `New feedback IDs: ${requests.map((request) => request.id).join(", ")}`,
    "",
    `Read ${feedbackFile} first and treat it as the durable source of truth.`,
    "Work in agent mode: inspect the referenced source files, make the changes, and run relevant verification.",
    "Do not modify or clear the feedback file; Compozer owns its lifecycle.",
    "",
    ...summaries,
  ].join("\n");
}

export async function dispatchToConfiguredAgent(request: AgentRequest): Promise<boolean> {
  const commandId = vscode.workspace
    .getConfiguration("compozer.adapter")
    .get<string>("agentCommand", "")
    .trim();

  if (!commandId) return false;
  const commands = await vscode.commands.getCommands(true);
  if (!commands.includes(commandId)) {
    throw new Error(`Configured agent command is not registered: ${commandId}`);
  }

  await vscode.commands.executeCommand(commandId, {
    prompt: request.prompt,
    feedback: request.feedback,
    project: request.project,
  });
  return true;
}

export async function openSource(feedback: CompozerFeedback): Promise<void> {
  const folders = vscode.workspace.workspaceFolders;
  if (!folders?.length) throw new Error("Open the target project as a VS Code workspace first.");

  let target: vscode.Uri | undefined;
  for (const folder of folders) {
    const candidate = vscode.Uri.joinPath(folder.uri, feedback.source.file);
    try {
      await vscode.workspace.fs.stat(candidate);
      target = candidate;
      break;
    } catch {
      // Try the next workspace folder.
    }
  }

  if (!target) throw new Error(`Source file was not found: ${feedback.source.file}`);
  const document = await vscode.workspace.openTextDocument(target);
  const editor = await vscode.window.showTextDocument(document);
  const position = new vscode.Position(
    Math.max(0, feedback.source.line - 1),
    Math.max(0, feedback.source.column - 1),
  );
  editor.selection = new vscode.Selection(position, position);
  editor.revealRange(new vscode.Range(position, position), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
}
