import type { CatalogTool } from "../types.js";

const DANGEROUS_NAME =
  /^(delete|remove|drop|destroy|truncate|wipe|erase|rm|unlink)(_|$)/i;

export interface PermissionPolicy {
  /** If set, only these server ids may be called. */
  allowServers?: string[];
  /** Always blocked server ids. */
  denyServers?: string[];
  /** Glob-ish tool name patterns, e.g. "delete_*" or exact names. */
  denyToolNames?: string[];
  /** When false (default), tools with dangerous name prefixes are blocked. */
  allowDangerous?: boolean;
}

export class PermissionDeniedError extends Error {
  readonly toolId: string;
  readonly reason: string;

  constructor(toolId: string, reason: string) {
    super(`Permission denied for ${toolId}: ${reason}`);
    this.name = "PermissionDeniedError";
    this.toolId = toolId;
    this.reason = reason;
  }
}

export function assertCallAllowed(tool: CatalogTool, policy: PermissionPolicy = {}): void {
  if (policy.denyServers?.includes(tool.serverId)) {
    throw new PermissionDeniedError(tool.id, `server "${tool.serverId}" is denied`);
  }

  if (policy.allowServers && policy.allowServers.length > 0) {
    if (!policy.allowServers.includes(tool.serverId)) {
      throw new PermissionDeniedError(tool.id, `server "${tool.serverId}" is not allowlisted`);
    }
  }

  for (const pattern of policy.denyToolNames ?? []) {
    if (matchesToolName(tool.name, pattern)) {
      throw new PermissionDeniedError(tool.id, `tool name matches deny pattern "${pattern}"`);
    }
  }

  if (policy.allowDangerous !== true && DANGEROUS_NAME.test(tool.name)) {
    throw new PermissionDeniedError(
      tool.id,
      `dangerous tool "${tool.name}" blocked (set allowDangerous to permit)`
    );
  }
}

function matchesToolName(name: string, pattern: string): boolean {
  if (pattern === name) {
    return true;
  }
  if (pattern.endsWith("*")) {
    return name.startsWith(pattern.slice(0, -1));
  }
  return false;
}

export function isDangerousToolName(name: string): boolean {
  return DANGEROUS_NAME.test(name);
}
