import type { OutputContract, SectionRule, ValidationFinding } from "./types.js";

type JsonRecord = Record<string, unknown>;

export function validateJsonResponse(output: string, contract: OutputContract): ValidationFinding[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(output);
  } catch {
    return [finding("MALFORMED_JSON", "Response is not valid JSON.")];
  }

  const response = isRecord(parsed) ? parsed : undefined;
  return [
    ...contract.required.flatMap((rule) => validateConfiguredField(response, rule, true)),
    ...contract.optional.flatMap((rule) => validateConfiguredField(response, rule, false)),
  ];
}

function validateConfiguredField(
  response: JsonRecord | undefined,
  rule: SectionRule,
  required: boolean,
): ValidationFinding[] {
  if (response === undefined || !Object.hasOwn(response, rule.key)) {
    return required
      ? [finding("MISSING_REQUIRED_SECTION", `Required field '${rule.key}' is missing.`, rule.key)]
      : [];
  }

  const value = response[rule.key];
  if (rule.valueType !== undefined && !hasValueType(value, rule.valueType)) {
    return [
      finding(
        "INVALID_FIELD_TYPE",
        `Required field '${rule.key}' must be a ${rule.valueType}.`,
        rule.key,
      ),
    ];
  }
  if (isEmpty(value)) {
    return [finding("EMPTY_REQUIRED_CONTENT", `Required field '${rule.key}' is empty.`, rule.key)];
  }
  return [];
}

function hasValueType(value: unknown, valueType: NonNullable<SectionRule["valueType"]>): boolean {
  switch (valueType) {
    case "array":
      return Array.isArray(value);
    case "object":
      return isRecord(value);
    default:
      return typeof value === valueType;
  }
}

function isEmpty(value: unknown): boolean {
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  if (isRecord(value)) return Object.keys(value).length === 0;
  return value === null || value === undefined;
}

function isRecord(value: unknown): value is JsonRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function finding(code: ValidationFinding["code"], message: string, location?: string): ValidationFinding {
  return location === undefined ? { code, message } : { code, message, location };
}
