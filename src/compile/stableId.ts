/** Canonical JSON for schema fingerprinting (sorted keys, stable). */
export function canonicalizeJson(value: unknown): string {
  return JSON.stringify(sortValue(value));
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortValue);
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).sort(([left], [right]) =>
      left.localeCompare(right)
    );
    const sorted: Record<string, unknown> = {};
    for (const [key, nested] of entries) {
      sorted[key] = sortValue(nested);
    }
    return sorted;
  }
  return value;
}

/** Stable content-addressed tool id: same server/name/schema → same id across surfaces. */
export function stableToolId(tool: {
  serverId: string;
  name: string;
  inputSchema: Record<string, unknown>;
}): string {
  const payload = canonicalizeJson({
    serverId: tool.serverId,
    name: tool.name,
    inputSchema: tool.inputSchema
  });
  return `st_${fnv1aHex(payload).slice(0, 12)}`;
}

/** Fingerprint used to detect duplicate tools (name + schema, ignore server). */
export function toolFingerprint(tool: {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}): string {
  const normalizedDescription = tool.description.replace(/\s+/g, " ").trim().toLowerCase();
  return canonicalizeJson({
    name: tool.name.toLowerCase(),
    description: normalizedDescription,
    inputSchema: tool.inputSchema
  });
}

/** Browser-safe FNV-1a 64-bit hex digest. */
function fnv1aHex(input: string): string {
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= BigInt(input.charCodeAt(index));
    hash = BigInt.asUintN(64, hash * prime);
  }
  return hash.toString(16).padStart(16, "0");
}
