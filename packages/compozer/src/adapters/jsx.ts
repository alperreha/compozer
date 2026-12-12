import { transformAsync, types as t, type PluginObj } from "@babel/core";
import path from "node:path";
import { SOURCE_ATTRIBUTES, type CompilerAdapter, type TransformContext } from "../compiler/core";

function fallbackComponentName(file: string): string {
  const basename = path.basename(file).replace(/\.[^.]+$/, "");
  return basename === "index" ? "Anonymous" : basename;
}

function componentNameFor(openingPath: any, fallback: string): string {
  let cursor = openingPath.parentPath;

  while (cursor) {
    if (cursor.isFunctionDeclaration?.() && cursor.node.id?.name) {
      return cursor.node.id.name;
    }

    if (cursor.isFunctionExpression?.() || cursor.isArrowFunctionExpression?.()) {
      const parent = cursor.parentPath;
      if (parent?.isVariableDeclarator?.() && t.isIdentifier(parent.node.id)) {
        return parent.node.id.name;
      }
      if (parent?.isObjectProperty?.() && t.isIdentifier(parent.node.key)) {
        return parent.node.key.name;
      }
    }

    if (cursor.isClassMethod?.() && cursor.node.key?.name === "render") {
      const classPath = cursor.findParent(
        (candidate: any) => candidate.isClassDeclaration?.() || candidate.isClassExpression?.(),
      );
      if (classPath?.node.id?.name) return classPath.node.id.name;
    }

    cursor = cursor.parentPath;
  }

  return fallback;
}

function hasAttribute(attributes: t.JSXAttribute[], name: string): boolean {
  return attributes.some(
    (attribute) => t.isJSXAttribute(attribute) && t.isJSXIdentifier(attribute.name, { name }),
  );
}

function sourceLocationPlugin({
  file,
  framework = "jsx",
  registerSource,
}: TransformContext): PluginObj {
  const fallback = fallbackComponentName(file);

  return {
    name: "rehash-compozer-source-location",
    visitor: {
      JSXOpeningElement(openingPath: any) {
        const node = openingPath.node as t.JSXOpeningElement;
        if (!t.isJSXIdentifier(node.name)) return;

        const tagName = node.name.name;
        // Only intrinsic elements are guaranteed to reach the browser DOM.
        if (tagName[0] !== tagName[0]?.toLowerCase()) return;
        if (!node.loc) return;

        const attributes = node.attributes.filter(t.isJSXAttribute);
        if (hasAttribute(attributes, SOURCE_ATTRIBUTES.id)) return;

        const line = node.loc.start.line;
        const column = node.loc.start.column + 1;
        const component = componentNameFor(openingPath, fallback);
        const id = registerSource({ line, column, component, framework });

        node.attributes.push(
          t.jsxAttribute(t.jsxIdentifier(SOURCE_ATTRIBUTES.id), t.stringLiteral(id)),
        );
      },
    },
  };
}

export const jsxAdapter: CompilerAdapter = {
  name: "jsx",
  supports: (id) => /\.[jt]sx$/.test(id),
  async transform(code, context) {
    const { id, file } = context;
    const isTypeScript = /\.[cm]?tsx?$/.test(id);
    const result = await transformAsync(code, {
      filename: id,
      sourceFileName: file,
      sourceMaps: true,
      configFile: false,
      babelrc: false,
      ast: false,
      code: true,
      parserOpts: {
        sourceType: "module",
        plugins: ["jsx", ...(isTypeScript ? (["typescript"] as const) : [])],
      },
      generatorOpts: {
        retainLines: true,
        decoratorsBeforeExport: true,
      },
      plugins: [sourceLocationPlugin(context)],
    });

    if (!result?.code) return null;
    return { code: result.code, map: result.map ?? null };
  },
};
