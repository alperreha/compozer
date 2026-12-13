import type { SourceLocation } from "../types";

function validText(value: unknown): value is string {
  return typeof value === "string" && !!value.trim() && !/[\x00-\x1f\x7f]/.test(value);
}

function position(source: SourceLocation) {
  return `${source.file}:${source.line}:${source.column}`;
}

/** Copy only v1 fields. Resolver metadata can be mutable and belongs to the host app. */
export function sourceChoices(definition: SourceLocation, callers: SourceLocation[]) {
  const choices = [definition];
  if (!Array.isArray(callers)) return choices;
  const seen = new Set([position(definition)]);
  for (const caller of callers) {
    if (!caller || !validText(caller.file) || !validText(caller.component)) continue;
    const file = caller.file.replaceAll("\\", "/").replace(/^\.\//, "");
    const { line, column, component, framework = definition.framework } = caller;
    if (
      !file ||
      /^[a-z][\w+.-]*:/i.test(file) ||
      file.split("/").some((part) => !part || part === ".." || part === ".") ||
      !Number.isSafeInteger(line) ||
      line < 1 ||
      !Number.isSafeInteger(column) ||
      column < 1 ||
      (framework !== undefined && !validText(framework))
    )
      continue;
    const source = { file, line, column, component, framework };
    const key = position(source);
    if (seen.has(key)) continue;
    seen.add(key);
    choices.push(source);
  }
  return choices;
}
