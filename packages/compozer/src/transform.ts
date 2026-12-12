import { jsxAdapter } from "./adapters/jsx";
import { transformWithAdapter, type TransformSourceOptions } from "./compiler/core";

export * from "./compiler/core";
export { jsxAdapter };

export function transformJsxSource(code: string, options: TransformSourceOptions) {
  return transformWithAdapter(jsxAdapter, code, options);
}

/** @deprecated Use transformJsxSource. */
export const transformReactSource = transformJsxSource;
