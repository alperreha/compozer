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
  /** User-approved preview values, in computed CSS pixels. */
  styleChanges?: Record<string, { before: string; after: string }>;
  source: SourceLocation;
  /** Present when the user had a choice of edit targets. */
  sourceKind?: "definition" | "call-site";
  element: ElementSnapshot;
  /** Other instances covered by the same comment. The first target remains above. */
  additionalTargets?: Array<{
    source: SourceLocation;
    sourceKind?: "definition" | "call-site";
    element: ElementSnapshot;
  }>;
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
  /** Enable the experimental live spacing editor. */
  styleEditor?: boolean;
  /** Override automatic React discovery or supply another framework's callers, nearest first. */
  resolveSourceChain?: (
    element: Element,
    source: SourceLocation,
  ) => SourceLocation[] | Promise<SourceLocation[]>;
  /** The definition stays first in the picker. Defaults to "definition". */
  defaultSource?: "definition" | "nearest-caller";
}
