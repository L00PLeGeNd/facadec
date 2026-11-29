import { describe, expect, it } from "vitest";

import config from "../examples/config.example.json" with { type: "json" };
import tasks from "../bench/tasks/example-tasks.json" with { type: "json" };

describe("scaffold", () => {
  it("loads the example config", () => {
    expect(config.servers.length).toBeGreaterThan(0);
    expect(config.servers[0]?.id).toBe("filesystem");
  });

  it("loads the example benchmark tasks", () => {
    expect(tasks.length).toBeGreaterThan(0);
    expect(tasks[0]?.query).toContain("README");
  });
});
