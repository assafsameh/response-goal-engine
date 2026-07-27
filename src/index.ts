export type { EngineError, Result } from "./errors.js";
export {
  resolveResponseGoalConfig,
  validateResponseGoalConfig,
} from "./config.js";
export { buildContract } from "./contract.js";
export { selectGoal } from "./goal.js";
export { augmentPrompt } from "./prompt.js";
export { approximateTokenCount } from "./token.js";
export { validateResponse } from "./validate.js";
export { validateJsonResponse } from "./validate-json.js";
export { validateLenientText } from "./validate-lenient.js";
export { validateMarkdownResponse } from "./validate-markdown.js";

// File-backed adapters deliberately remain opt-in package subpaths. Keeping
// them out of this barrel leaves the core entry point provider- and runtime-neutral.
export type {
  BuildContractOptions,
  Enforcement,
  EnforcementPolicy,
  GoalSelector,
  OutputContract,
  OutputValidator,
  ResponseFormat,
  ResponseGoal,
  ResponseGoalConfig,
  ResponseGoalConfigSource,
  SectionRule,
  TaskContext,
  TaskTypePolicy,
  TokenCounter,
  ValidationFinding,
  ValidationReasonCode,
  ValidationResult,
} from "./types.js";
