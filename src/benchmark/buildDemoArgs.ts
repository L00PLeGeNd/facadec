import { resolve } from "node:path";

import type { CatalogTool } from "../types.js";

/** Build minimal valid-ish arguments from a tool schema for execution probes. */
export function buildDemoArgs(tool: CatalogTool, query: string): Record<string, unknown> {
  const schema = tool.inputSchema;
  const required = Array.isArray(schema.required)
    ? schema.required.filter((item): item is string => typeof item === "string")
    : [];
  const properties =
    schema.properties && typeof schema.properties === "object"
      ? (schema.properties as Record<string, { type?: string }>)
      : {};

  const sandboxPath = resolve(process.cwd(), ".facadec-sandbox");
  const args: Record<string, unknown> = {};

  for (const key of required) {
    const type = properties[key]?.type;
    if (type === "number" || type === "integer") {
      args[key] = 1;
    } else if (type === "boolean") {
      args[key] = true;
    } else if (type === "array") {
      args[key] = [];
    } else if (type === "object") {
      args[key] = {};
    } else if (key === "path") {
      args[key] = guessPath(query, sandboxPath);
    } else if (key === "message") {
      args[key] = query;
    } else {
      args[key] = query;
    }
  }

  if (Object.keys(args).length === 0 && properties.path) {
    args.path = guessPath(query, sandboxPath);
  }
  if (Object.keys(args).length === 0 && properties.query) {
    args.query = query;
  }

  return args;
}

function guessPath(query: string, sandboxPath: string): string {
  const lower = query.toLowerCase();
  if (lower.includes("sandbox") || lower.includes("directory") || lower.includes("list")) {
    return sandboxPath;
  }
  if (lower.includes("readme")) {
    return resolve(sandboxPath, "README.md");
  }
  return resolve(sandboxPath, "README.md");
}
