import { describe, expect, it } from "vitest";

import { collectTools } from "../src/catalog/collectTools.js";
import { parseConfig } from "../src/config/loadConfig.js";

const sampleConfig = JSON.stringify({
  servers: [
    {
      id: "filesystem",
      transport: "stdio",
      description: "Local file access.",
      mockTools: [
        {
          name: "read_file",
          description: "Read a file.",
          inputSchema: {
            type: "object",
            properties: { path: { type: "string" } },
            required: ["path"]
          }
        }
      ]
    }
  ]
});

describe("config loading", () => {
  it("parses valid config", () => {
    const config = parseConfig(sampleConfig);
    expect(config.servers[0]?.id).toBe("filesystem");
  });

  it("rejects stdio servers without command or mock tools", () => {
    expect(() =>
      parseConfig(
        JSON.stringify({
          servers: [
            {
              id: "broken",
              transport: "stdio",
              description: "No command."
            }
          ]
        })
      )
    ).toThrow(/mockTools/i);
  });
});

describe("tool collection", () => {
  it("normalizes mock tools into a catalog", async () => {
    const config = parseConfig(sampleConfig);
    const tools = await collectTools(config);

    expect(tools).toHaveLength(1);
    expect(tools[0]).toMatchObject({
      id: "filesystem.read_file",
      serverId: "filesystem",
      name: "read_file",
      sourceTransport: "stdio"
    });
  });
});
