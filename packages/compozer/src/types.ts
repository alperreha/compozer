export interface SourceLocation {
  file: string;
  line: number;
  column: number;
  component: string;
  framework?: CompozerFramework;
}

export type CompozerFramework = "react" | "solid" | "jsx" | (string & {});

export interface SourceManifestEntry extends SourceLocation {
  id: string;
}

export interface SourceManifest {
  version: 1;
  entries: Record<string, SourceManifestEntry>;
}

export interface ElementSnapshot {
  tag: string;
  text: string;
  selector: string;
}

export type FeedbackStatus = "pending" | "submitting" | "submitted" | "error";

export interface CompozerFeedback {
  id: string;
  message: string;
  source: SourceLocation;
  element: ElementSnapshot;
  page: {
    url: string;
    title: string;
  };
  createdAt: string;
  status: FeedbackStatus;
}

export interface FeedbackBatch {
  project?: string;
  feedbacks: CompozerFeedback[];
}

export interface FeedbackStore {
  version: 1;
  project: string;
  updatedAt: string;
  feedbacks: CompozerFeedback[];
}

export interface CompozerOverlayOptions {
  endpoint?: string;
  openEndpoint?: string;
  manifestEndpoint?: string;
  project?: string;
  storageKey?: string;
  /** Use "mod" to accept either Command or Ctrl. */
  shortcut?: string;
  initiallyActive?: boolean;
}
