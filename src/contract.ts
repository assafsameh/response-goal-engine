import { validateResponseGoalConfig } from "./config.js";
import type { EngineError, Result } from "./errors.js";
import type {
  BuildContractOptions,
  OutputContract,
  ResponseGoal,
  ResponseGoalConfig,
  SectionRule,
  TaskTypePolicy,
  TokenCounter,
} from "./types.js";

const approximateTokenCounter: TokenCounter = (value) => {
  const trimmed = value.trim();
  return trimmed === "" ? 0 : trimmed.split(/\s+/u).length;
};

export function buildContract(
  goal: ResponseGoal,
  config: ResponseGoalConfig,
  options: BuildContractOptions = {},
): Result<OutputContract, EngineError> {
  const validated = validateResponseGoalConfig(config);
  if (!validated.ok) return validated;

  const policy = mergePolicy(validated.value.defaults, validated.value.taskTypes?.[goal.taskType]);
  const required = policy.required ?? [];
  const optional = policy.optional ?? [];
  const prohibited = policy.prohibited ?? [];
  const contradiction = findContradiction(required, optional, prohibited);
  if (contradiction) return contradictory(contradiction);
  if (
    policy.softTargetTokens !== undefined
    && policy.hardCeilingTokens !== undefined
    && policy.softTargetTokens > policy.hardCeilingTokens
  ) {
    return contradictory("Soft token target cannot exceed the hard token ceiling.");
  }

  return {
    ok: true,
    value: deepFreeze({
      goal: { ...goal },
      format: policy.format ?? "markdown",
      required: required.map(copyRule),
      optional: optional.map(copyRule),
      prohibited: [...prohibited],
      completion: [...(policy.completion ?? [])],
      softTargetTokens: policy.softTargetTokens,
      hardCeilingTokens: policy.hardCeilingTokens,
      enforcement: { ...(policy.enforcement ?? {}) },
      tokenCounter: options.tokenCounter ?? approximateTokenCounter,
    }),
  };
}

function mergePolicy(defaults?: TaskTypePolicy, taskPolicy?: TaskTypePolicy): TaskTypePolicy {
  return {
    ...defaults,
    ...taskPolicy,
    enforcement: { ...defaults?.enforcement, ...taskPolicy?.enforcement },
  };
}

function copyRule(rule: SectionRule): SectionRule {
  return { ...rule };
}

function findContradiction(
  required: readonly SectionRule[],
  optional: readonly SectionRule[],
  prohibited: readonly string[],
): string | undefined {
  const prohibitedNames = new Set(prohibited.map(normalizeHeading));
  const requiredKeys = new Set<string>();
  const headings = new Set<string>();

  for (const rule of required) {
    const key = normalizeKey(rule.key);
    if (prohibitedNames.has(normalizeHeading(rule.key))) {
      return `Required section '${rule.key}' is prohibited.`;
    }
    if (requiredKeys.has(key)) return `Required section '${rule.key}' is duplicated.`;
    requiredKeys.add(key);
    const heading = normalizeHeading(rule.heading ?? rule.key);
    if (prohibitedNames.has(heading)) {
      return `Required heading '${rule.heading ?? rule.key}' is prohibited.`;
    }
    if (headings.has(heading)) return `Markdown heading '${rule.heading ?? rule.key}' is duplicated.`;
    headings.add(heading);
  }

  for (const rule of optional) {
    const key = normalizeKey(rule.key);
    if (prohibitedNames.has(normalizeHeading(rule.key))) {
      return `Optional section '${rule.key}' is prohibited.`;
    }
    const heading = normalizeHeading(rule.heading ?? rule.key);
    if (prohibitedNames.has(heading)) {
      return `Optional heading '${rule.heading ?? rule.key}' is prohibited.`;
    }
    if (headings.has(heading)) return `Markdown heading '${rule.heading ?? rule.key}' is duplicated.`;
    headings.add(heading);
  }
  return undefined;
}

function normalizeKey(value: string): string {
  return value.trim().toLowerCase();
}

function normalizeHeading(value: string): string {
  return value.trim().replace(/^#+\s*/u, "").replace(/\s+/gu, " ").toLowerCase();
}

function contradictory(message: string): Result<never, EngineError> {
  return { ok: false, error: { code: "CONTRADICTORY_CONTRACT", message } };
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object") {
    for (const item of Object.values(value as Record<string, unknown>)) deepFreeze(item);
    Object.freeze(value);
  }
  return value;
}
