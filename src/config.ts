import type { EngineError, Result } from "./errors.js";
import type {
  Enforcement,
  EnforcementPolicy,
  ResponseFormat,
  ResponseGoalConfig,
  SectionRule,
} from "./types.js";

type UnknownRecord = Record<string, unknown>;
const FORMATS: readonly ResponseFormat[] = ["json", "markdown", "lenient-text"];
const ENFORCEMENTS: readonly Enforcement[] = ["error", "warning"];
const ENFORCEMENT_REASON_CODES: ReadonlySet<string> = new Set([
  "MALFORMED_JSON",
  "INVALID_FIELD_TYPE",
  "MISSING_REQUIRED_SECTION",
  "EMPTY_REQUIRED_CONTENT",
  "MISSING_COMPLETION_RULE",
  "PROHIBITED_CONTENT",
  "UNKNOWN_MARKDOWN_HEADING",
  "HARD_CEILING_EXCEEDED",
] satisfies readonly (keyof EnforcementPolicy)[]);
const VALUE_TYPES = ["string", "array", "object", "boolean", "number"] as const;

export function resolveResponseGoalConfig(defaults?: ResponseGoalConfig, fileConfig?: ResponseGoalConfig, overrides?: ResponseGoalConfig): Result<ResponseGoalConfig, EngineError> {
  return validateResponseGoalConfig(mergeConfig(defaults, fileConfig, overrides));
}

export function validateResponseGoalConfig(config: ResponseGoalConfig): Result<ResponseGoalConfig, EngineError> {
  if (!isPlainObject(config)) return invalidConfig("config", "Configuration must be a plain object.");
  const defaultsError = validatePolicy(config.defaults, "defaults");
  if (defaultsError) return defaultsError;
  const consumersError = validateConsumers(config.consumers);
  if (consumersError) return consumersError;
  const taskTypesError = validateTaskTypes(config.taskTypes);
  if (taskTypesError) return taskTypesError;
  return { ok: true, value: clone(config) as ResponseGoalConfig };
}

function mergeConfig(...configs: readonly (ResponseGoalConfig | undefined)[]): ResponseGoalConfig {
  return configs.reduce<UnknownRecord>((merged, config) => config === undefined ? merged : mergeValues(merged, config) as UnknownRecord, {}) as ResponseGoalConfig;
}

function mergeValues(previous: unknown, next: unknown): unknown {
  if (Array.isArray(next)) return next.map(clone);
  if (isPlainObject(previous) && isPlainObject(next)) {
    const result: UnknownRecord = {};
    for (const key of Object.keys(previous)) result[key] = clone(previous[key]);
    for (const key of Object.keys(next)) result[key] = key in result ? mergeValues(result[key], next[key]) : clone(next[key]);
    return result;
  }
  return clone(next);
}

function clone(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(clone);
  if (isPlainObject(value)) {
    const result: UnknownRecord = {};
    for (const key of Object.keys(value)) result[key] = clone(value[key]);
    return result;
  }
  return value;
}

function validateConsumers(value: unknown): Result<ResponseGoalConfig, EngineError> | undefined {
  if (value === undefined) return undefined;
  if (!isPlainObject(value)) return invalidConfig("consumers", "Consumers must be a plain object.");
  for (const [consumer, policy] of Object.entries(value)) {
    if (!isNonEmptyString(consumer)) return invalidConfig(`consumers.${consumer}`, "Consumer identifiers must not be empty.");
    if (!isPlainObject(policy)) return invalidConfig(`consumers.${consumer}`, "Consumer policy must be a plain object.");
    if (policy.decision !== undefined && !isNonEmptyString(policy.decision)) return invalidConfig(`consumers.${consumer}.decision`, "Decision must be a non-empty string.");
  }
  return undefined;
}

function validateTaskTypes(value: unknown): Result<ResponseGoalConfig, EngineError> | undefined {
  if (value === undefined) return undefined;
  if (!isPlainObject(value)) return invalidConfig("taskTypes", "Task types must be a plain object.");
  for (const [taskType, policy] of Object.entries(value)) {
    if (!isNonEmptyString(taskType)) return invalidConfig(`taskTypes.${taskType}`, "Task type identifiers must not be empty.");
    const error = validatePolicy(policy, `taskTypes.${taskType}`);
    if (error) return error;
  }
  return undefined;
}

function validatePolicy(value: unknown, location: string): Result<ResponseGoalConfig, EngineError> | undefined {
  if (value === undefined) return undefined;
  if (!isPlainObject(value)) return invalidConfig(location, "Policy must be a plain object.");
  if (value.consumer !== undefined && !isNonEmptyString(value.consumer)) return invalidConfig(`${location}.consumer`, "Consumer must be a non-empty string.");
  if (value.decision !== undefined && !isNonEmptyString(value.decision)) return invalidConfig(`${location}.decision`, "Decision must be a non-empty string.");
  if (value.format !== undefined && !FORMATS.includes(value.format as ResponseFormat)) return invalidConfig(`${location}.format`, "Format is not supported.");
  for (const key of ["softTargetTokens", "hardCeilingTokens"] as const) {
    if (value[key] !== undefined && (!Number.isFinite(value[key]) || (value[key] as number) <= 0)) return invalidConfig(`${location}.${key}`, "Token values must be positive finite numbers.");
  }
  for (const key of ["required", "optional"] as const) {
    const error = validateSectionRules(value[key], `${location}.${key}`, key === "required");
    if (error) return error;
  }
  for (const key of ["prohibited", "completion"] as const) {
    const error = validateStringList(value[key], `${location}.${key}`);
    if (error) return error;
  }
  if (value.enforcement !== undefined) {
    if (!isPlainObject(value.enforcement)) return invalidConfig(`${location}.enforcement`, "Enforcement must be a plain object.");
    for (const [reason, enforcement] of Object.entries(value.enforcement)) {
      if (!ENFORCEMENT_REASON_CODES.has(reason)) return invalidConfig(`${location}.enforcement.${reason}`, "Enforcement reason code is not supported.");
      if (!ENFORCEMENTS.includes(enforcement as Enforcement)) return invalidConfig(`${location}.enforcement.${reason}`, "Enforcement must be error or warning.");
    }
  }
  return undefined;
}

function validateSectionRules(value: unknown, location: string, uniqueKeys: boolean): Result<ResponseGoalConfig, EngineError> | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) return invalidConfig(location, "Rule list must be an array.");
  const keys = new Set<string>();
  for (const [index, entry] of value.entries()) {
    const entryLocation = `${location}[${index}]`;
    if (!isPlainObject(entry)) return invalidConfig(entryLocation, "Section rules must be plain objects.");
    const rule = entry as SectionRule;
    if (!isNonEmptyString(rule.key)) return invalidConfig(`${entryLocation}.key`, "Section key must be a non-empty identifier.");
    if (rule.heading !== undefined && !isNonEmptyString(rule.heading)) return invalidConfig(`${entryLocation}.heading`, "Heading must be a non-empty string.");
    if (rule.valueType !== undefined && !VALUE_TYPES.includes(rule.valueType)) return invalidConfig(`${entryLocation}.valueType`, "Value type is not supported.");
    if (uniqueKeys && keys.has(rule.key)) return invalidConfig(`${entryLocation}.key`, "Required section keys must be unique.");
    keys.add(rule.key);
  }
  return undefined;
}

function validateStringList(value: unknown, location: string): Result<ResponseGoalConfig, EngineError> | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) return invalidConfig(location, "Rule list must be an array.");
  for (const [index, entry] of value.entries()) {
    if (!isNonEmptyString(entry)) return invalidConfig(`${location}[${index}]`, "Rule values must be non-empty strings.");
  }
  return undefined;
}

function invalidConfig(location: string, message: string): Result<never, EngineError> {
  return { ok: false, error: { code: "INVALID_CONFIG", message, location } };
}

function isPlainObject(value: unknown): value is UnknownRecord {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}
