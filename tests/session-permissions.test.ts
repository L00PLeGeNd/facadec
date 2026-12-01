import { describe, expect, it } from "vitest";

import { CallTimeoutError, withTimeoutRetry } from "../src/runtime/retry.js";
import {
  PermissionDeniedError,
  assertCallAllowed,
  isDangerousToolName
} from "../src/runtime/permissions.js";
import { RuntimeSession } from "../src/runtime/session.js";
import { ToolcRuntime } from "../src/runtime/runtime.js";
import type { CatalogTool, CompiledSurface } from "../src/types.js";

const catalog: CatalogTool[] = [
  {
    id: "filesystem.read_file",
    serverId: "filesystem",
    name: "read_file",
    description: "Read a file from the workspace by path.",
    inputSchema: {
      type: "object",
      properties: { path: { type: "string" } },
      required: ["path"]
    },
    sourceTransport: "stdio"
  },
  {
    id: "filesystem.delete_file",
    serverId: "filesystem",
    name: "delete_file",
    description: "Delete a file from the workspace.",
    inputSchema: {
      type: "object",
      properties: { path: { type: "string" } },
      required: ["path"]
    },
    sourceTransport: "stdio"
  }
];

function fakeSurface(surfaceId: string): CompiledSurface {
  return {
    surfaceId,
    query: "q",
    rawToolCount: 1,
    selectedToolCount: 1,
    tools: [],
    families: [],
    facadeTools: []
  };
}

describe("RuntimeSession", () => {
  it("evicts oldest surfaces beyond maxSurfaces", () => {
    const session = new RuntimeSession({ maxSurfaces: 2, ttlMs: 0 });
    session.remember(fakeSurface("s1"));
    session.remember(fakeSurface("s2"));
    session.remember(fakeSurface("s3"));

    expect(session.size()).toBe(2);
    expect(() => session.get("s1")).toThrow(/Unknown surface/);
    expect(session.get("s3").surfaceId).toBe("s3");
  });
});

describe("permissions", () => {
  it("detects dangerous tool names", () => {
    expect(isDangerousToolName("delete_file")).toBe(true);
    expect(isDangerousToolName("read_file")).toBe(false);
  });

  it("blocks dangerous tools unless allowDangerous is set", () => {
    expect(() => assertCallAllowed(catalog[1]!)).toThrow(PermissionDeniedError);
    expect(() => assertCallAllowed(catalog[1]!, { allowDangerous: true })).not.toThrow();
  });

  it("enforces server allowlists", () => {
    expect(() =>
      assertCallAllowed(catalog[0]!, { allowServers: ["github"] })
    ).toThrow(/not allowlisted/);
  });

  it("blocks dangerous calls through ToolcRuntime", async () => {
    const runtime = new ToolcRuntime(catalog, {
      permissions: { allowDangerous: false }
    });

    await expect(runtime.call("filesystem.delete_file", { path: "x" })).rejects.toThrow(
      PermissionDeniedError
    );

    const allowed = new ToolcRuntime(catalog, { permissions: { allowDangerous: true } });
    const result = await allowed.call("filesystem.delete_file", { path: "x" });
    expect(result.resolvedToolId).toBe("filesystem.delete_file");
  });
});

describe("withTimeoutRetry", () => {
  it("times out slow operations", async () => {
    await expect(
      withTimeoutRetry(
        "slow",
        async () => {
          await new Promise((resolve) => setTimeout(resolve, 50));
          return "ok";
        },
        { timeoutMs: 10, retries: 0 }
      )
    ).rejects.toBeInstanceOf(CallTimeoutError);
  });

  it("retries retryable failures then succeeds", async () => {
    let attempts = 0;
    const value = await withTimeoutRetry(
      "flaky",
      async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new CallTimeoutError("flaky", 1);
        }
        return "done";
      },
      { timeoutMs: 100, retries: 1, retryDelayMs: 1 }
    );

    expect(value).toBe("done");
    expect(attempts).toBe(2);
  });
});
