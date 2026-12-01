import { describe, expect, it } from "vitest";

import {
  ArgumentValidationError,
  validateToolArguments
} from "../src/runtime/validateArgs.js";

describe("validateToolArguments", () => {
  const schema = {
    type: "object",
    properties: {
      path: { type: "string" },
      limit: { type: "integer" }
    },
    required: ["path"]
  };

  it("accepts valid arguments", () => {
    expect(() =>
      validateToolArguments("filesystem.read_file", schema, { path: "README.md", limit: 2 })
    ).not.toThrow();
  });

  it("rejects missing required properties", () => {
    expect(() => validateToolArguments("filesystem.read_file", schema, {})).toThrow(
      ArgumentValidationError
    );
  });

  it("rejects wrong property types", () => {
    expect(() =>
      validateToolArguments("filesystem.read_file", schema, { path: 12 as unknown as string })
    ).toThrow(/path: expected string/);
  });

  it("skips validation when schema is absent", () => {
    expect(() => validateToolArguments("x.y", undefined, { anything: true })).not.toThrow();
  });
});
