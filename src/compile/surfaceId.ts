/** Stable short id for one compiled search surface. */
export function createSurfaceId(): string {
  return `s_${toHex(randomBytes(4))}`;
}

/** Compiled tool id scoped to a surface: `{toolId}#{surfaceId}`. */
export function compiledToolId(toolId: string, surfaceId: string): string {
  return `${toolId}#${surfaceId}`;
}

/** Legacy alias still accepted by describe/call resolvers. */
export function legacyCompiledToolId(toolId: string): string {
  return `${toolId}#compiled`;
}

function randomBytes(size: number): Uint8Array {
  const bytes = new Uint8Array(size);
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === "function") {
    cryptoObj.getRandomValues(bytes);
    return bytes;
  }
  for (let index = 0; index < size; index += 1) {
    bytes[index] = Math.floor(Math.random() * 256);
  }
  return bytes;
}

function toHex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
