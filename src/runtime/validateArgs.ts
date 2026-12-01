export interface ValidationIssue {
  path: string;
  message: string;
}

export class ArgumentValidationError extends Error {
  readonly issues: ValidationIssue[];

  constructor(toolId: string, issues: ValidationIssue[]) {
    const detail = issues.map((issue) => `${issue.path}: ${issue.message}`).join("; ");
    super(`Invalid arguments for ${toolId}: ${detail}`);
    this.name = "ArgumentValidationError";
    this.issues = issues;
  }
}

/**
 * Lightweight JSON Schema subset validator for MCP tool inputSchema.
 * Covers type, required, and shallow property types — enough for a call boundary.
 */
export function validateToolArguments(
  toolId: string,
  schema: Record<string, unknown> | undefined,
  args: Record<string, unknown>
): void {
  if (!schema || typeof schema !== "object") {
    return;
  }

  const issues = collectIssues(schema, args, "$");
  if (issues.length > 0) {
    throw new ArgumentValidationError(toolId, issues);
  }
}

function collectIssues(
  schema: Record<string, unknown>,
  value: unknown,
  path: string
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const expectedType = schema.type;

  if (expectedType !== undefined && !matchesType(value, expectedType)) {
    issues.push({
      path,
      message: `expected ${formatType(expectedType)}, got ${valueType(value)}`
    });
    return issues;
  }

  if (isObjectRecord(value) && (expectedType === "object" || expectedType === undefined)) {
    const required = Array.isArray(schema.required)
      ? schema.required.filter((item): item is string => typeof item === "string")
      : [];

    for (const key of required) {
      if (!(key in value) || value[key] === undefined) {
        issues.push({ path: pathJoin(path, key), message: "required property missing" });
      }
    }

    const properties = isObjectRecord(schema.properties) ? schema.properties : undefined;
    if (properties) {
      for (const [key, rawPropSchema] of Object.entries(properties)) {
        if (!(key in value) || value[key] === undefined) {
          continue;
        }
        if (!isObjectRecord(rawPropSchema)) {
          continue;
        }
        issues.push(...collectIssues(rawPropSchema, value[key], pathJoin(path, key)));
      }
    }
  }

  if (Array.isArray(value) && expectedType === "array") {
    const itemSchema = isObjectRecord(schema.items) ? schema.items : undefined;
    if (itemSchema) {
      value.forEach((item, index) => {
        issues.push(...collectIssues(itemSchema, item, `${path}[${index}]`));
      });
    }
  }

  return issues;
}

function matchesType(value: unknown, expected: unknown): boolean {
  const types = Array.isArray(expected) ? expected : [expected];
  return types.some((type) => {
    if (typeof type !== "string") {
      return true;
    }
    switch (type) {
      case "object":
        return isObjectRecord(value);
      case "array":
        return Array.isArray(value);
      case "string":
        return typeof value === "string";
      case "number":
        return typeof value === "number" && Number.isFinite(value);
      case "integer":
        return typeof value === "number" && Number.isInteger(value);
      case "boolean":
        return typeof value === "boolean";
      case "null":
        return value === null;
      default:
        return true;
    }
  });
}

function formatType(expected: unknown): string {
  if (Array.isArray(expected)) {
    return expected.join("|");
  }
  return String(expected);
}

function valueType(value: unknown): string {
  if (value === null) {
    return "null";
  }
  if (Array.isArray(value)) {
    return "array";
  }
  return typeof value;
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function pathJoin(base: string, key: string): string {
  return base === "$" ? key : `${base}.${key}`;
}
