import { describe, expect, it } from "vitest";

import { collectTools } from "../src/catalog/collectTools.js";
import { loadConfig } from "../src/config/loadConfig.js";
import { ToolcRuntime } from "../src/runtime/runtime.js";
import { UpstreamClientPool } from "../src/runtime/upstreamPool.js";

describe("multi-server live example", () => {
  it("collects echo + notes tools and can call list_notes", async () => {
    const config = await loadConfig("examples/config.multi.live.example.json");
    const catalog = await collectTools(config, { preferLive: true });
    const ids = catalog.map((tool) => tool.id);

    expect(ids).toEqual(
      expect.arrayContaining(["echo.echo_message", "notes.list_notes", "notes.read_note"])
    );

    const upstream = new UpstreamClientPool(config.servers, true);
    const runtime = new ToolcRuntime(catalog, { upstream });

    try {
      const search = runtime.search("list notes in the notes store");
      expect(search.matches.some((match) => match.id.includes("notes"))).toBe(true);

      const called = await runtime.call("notes.list_notes", {});
      expect(called.mode).toBe("live");
      expect(called.result.mock).toBe(false);
      if (!called.result.mock) {
        expect(called.result.ok).toBe(true);
        expect(JSON.stringify(called.result.content)).toContain("welcome");
      }
    } finally {
      await runtime.close();
    }
  }, 45_000);
});
