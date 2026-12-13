import { createHash } from "node:crypto";
import path from "node:path";
import type { CompozerFramework, SourceLocation, SourceManifestEntry } from "../types";

export const SOURCE_ATTRIBUTES = {
  id: "data-compozer-id",
} as const;

export interface TransformSourceOptions {
  id: string;
  root: string;
  framework?: CompozerFramework;
  /** Track React JSX call sites in development. Defaults to true for React. */
  reactCallSites?: boolean;
}

export interface TransformSourceResult {
  code: string;
  map: any;
  manifest: SourceManifestEntry[];
}

export interface TransformContext extends TransformSourceOptions {
  /** Project-relative path with forward slashes. */
  file: string;
  /** Register an opening tag at a one-based source position. */
  registerSource(location: Omit<SourceLocation, "file">): string;
}

type Output = Pick<TransformSourceResult, "code" | "map"> | null;

export interface CompilerAdapter {
  name: string;
  supports(id: string): boolean;
  transform(code: string, context: TransformContext): Output | Promise<Output>;
}

function sourceId(relativeFile: string, line: number, column: number): string {
  return createHash("sha256")
    .update(`${relativeFile}:${line}:${column}`)
    .digest("hex")
    .slice(0, 12);
}

export async function transformWithAdapter(
  adapter: CompilerAdapter,
  code: string,
  options: TransformSourceOptions,
): Promise<TransformSourceResult | null> {
  const id = options.id.split("?", 1)[0];
  const file = path.relative(options.root, id).split(path.sep).join("/");
  const manifest: SourceManifestEntry[] = [];
  const result = await adapter.transform(code, {
    ...options,
    id,
    file,
    registerSource(location) {
      const { line, column } = location;
      if (!Number.isInteger(line) || !Number.isInteger(column) || line < 1 || column < 1) {
        throw new Error(`${adapter.name} returned an invalid source position for ${file}`);
      }
      const source = sourceId(file, line, column);
      manifest.push({ ...location, id: source, file });
      return source;
    },
  });
  return result && { ...result, manifest };
}
