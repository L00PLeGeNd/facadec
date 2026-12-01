import { describe, expect, it } from "vitest";

import { extractSchemaTerms, schemaOverlapScore } from "../src/retrieve/schemaSignals.js";
import { selectTools } from "../src/retrieve/selectTools.js";
import type { CatalogTool } from "../src/types.js";

describe("schema signals", () => {
  it("extracts property and required terms", () => {
    const terms = extractSchemaTerms({
      type: "object",
      properties: {
        path: { type: "string", description: "workspace path" },
        encoding: { type: "string" }
      },
      required: ["path"]
    });

    expect(terms).toEqual(expect.arrayContaining(["path", "encoding", "workspace"]));
  });

  it("scores query overlap against schema terms", () => {
    expect(schemaOverlapScore(["path", "readme"], ["path", "encoding"], 3)).toBe(3);
  });

  it("lets schema-aware ranking prefer tools whose args match the query", () => {
    const catalog: CatalogTool[] = [
      {
        id: "alpha.lookup",
        serverId: "alpha",
        name: "lookup",
        description: "Generic lookup helper.",
        inputSchema: {
          type: "object",
          properties: { id: { type: "string" } },
          required: ["id"]
        },
        sourceTransport: "stdio"
      },
      {
        id: "beta.lookup_checksum",
        serverId: "beta",
        name: "lookup_checksum",
        description: "Generic lookup helper.",
        inputSchema: {
          type: "object",
          properties: { checksum: { type: "string", description: "content checksum" } },
          required: ["checksum"]
        },
        sourceTransport: "stdio"
      }
    ];

    const rules = selectTools("lookup resource by checksum", catalog, 2, {
      strategy: "rules",
      schemaAware: true
    });
    expect(rules[0]?.id).toBe("beta.lookup_checksum");
  });
});
