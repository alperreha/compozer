import type { CompozerFeedback, FeedbackBatch } from "@alperreha/compozer";

export interface AdapterEnvelope extends FeedbackBatch {
  version?: number;
  sentAt?: string;
  action?: "generate" | "queue";
  feedbackFile?: string;
}

export interface AdapterClearEnvelope {
  version?: number;
  project?: string;
  feedbackFile?: string;
}

export interface AgentRequest {
  id: string;
  project: string;
  prompt: string;
  feedback: CompozerFeedback;
  receivedAt: string;
}

export interface CompozerAdapterApi {
  onDidReceiveFeedback(listener: (request: AgentRequest) => unknown): { dispose(): void };
  getQueue(): readonly AgentRequest[];
  clearQueue(): void;
}

export interface EditorGenerateRequest {
  project: string;
  feedbackFile: string;
  requests: readonly AgentRequest[];
  prompt: string;
}

export interface EditorGenerateResult {
  provider: string;
  submitted: boolean;
}

export interface AiEditorAdapter {
  readonly id: string;
  generate(request: EditorGenerateRequest): Promise<EditorGenerateResult>;
}
