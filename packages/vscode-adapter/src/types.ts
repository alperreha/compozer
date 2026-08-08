import type { CompozerFeedback, FeedbackBatch } from "@rehash/compozer";

export interface AdapterEnvelope extends FeedbackBatch {
  version?: number;
  sentAt?: string;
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
}
