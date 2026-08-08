import * as vscode from "vscode";
import type {
  AiEditorAdapter,
  EditorGenerateRequest,
  EditorGenerateResult,
} from "./types";

const COPILOT_CHAT_EXTENSION = "GitHub.copilot-chat";
const NEW_CHAT_COMMAND = "workbench.action.chat.newChat";
const OPEN_CHAT_COMMAND = "workbench.action.chat.open";

export class VscodeCopilotAdapter implements AiEditorAdapter {
  readonly id = "vscode-copilot";

  async generate(request: EditorGenerateRequest): Promise<EditorGenerateResult> {
    const copilot = vscode.extensions.getExtension(COPILOT_CHAT_EXTENSION);
    if (!copilot) {
      throw new Error("GitHub Copilot Chat is not installed in this VS Code window.");
    }
    if (!copilot.isActive) await copilot.activate();

    const commands = await vscode.commands.getCommands(true);
    if (!commands.includes(OPEN_CHAT_COMMAND)) {
      throw new Error("This VS Code version does not expose the Copilot Chat open command.");
    }

    const configuration = vscode.workspace.getConfiguration("compozer.adapter.copilot");
    const autoSubmit = configuration.get<boolean>("autoSubmit", true);
    const newConversation = configuration.get<boolean>("newConversation", true);
    const mode = configuration.get<"agent" | "edit" | "ask">("mode", "agent");

    if (newConversation && commands.includes(NEW_CHAT_COMMAND)) {
      await vscode.commands.executeCommand(NEW_CHAT_COMMAND);
    }

    await vscode.commands.executeCommand(OPEN_CHAT_COMMAND, {
      query: request.prompt,
      isPartialQuery: !autoSubmit,
      mode,
    });

    return { provider: this.id, submitted: autoSubmit };
  }
}
