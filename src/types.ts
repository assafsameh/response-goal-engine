import type { EngineError, Result } from "./errors.js";

export type ResponseFormat = "json" | "markdown" | "lenient-text";
export type Enforcement = "error" | "warning";
export type ValidationReasonCode =
  | "MALFORMED_JSON"
  | "INVALID_FIELD_TYPE"
  | "MISSING_REQUIRED_SECTION"
  | "EMPTY_REQUIRED_CONTENT"
  | "MISSING_COMPLETION_RULE"
  | "PROHIBITED_CONTENT"
  | "UNKNOWN_MARKDOWN_HEADING"
  | "SOFT_TARGET_EXCEEDED"
  | "HARD_CEILING_EXCEEDED"
  | "LENIENT_VALIDATION_USED";
export type ValidationFinding = {
  code: ValidationReasonCode;
  message: string;
  location?: string;
};
export type ValidationResult = {
  valid: boolean;
  complete: boolean;
  confidence: "high" | "reduced";
  errors: readonly ValidationFinding[];
  warnings: readonly ValidationFinding[];
};
export type TaskContext = {
  taskType?: string;
  consumer?: string;
  decision?: string;
};
export type SectionRule = {
  key: string;
  heading?: string;
  valueType?: "string" | "array" | "object" | "boolean" | "number";
};
export type EnforcementPolicy = Partial<
  Record<
    Exclude<
      ValidationReasonCode,
      "SOFT_TARGET_EXCEEDED" | "LENIENT_VALIDATION_USED"
    >,
    Enforcement
  >
>;
export type TaskTypePolicy = {
  consumer?: string;
  decision?: string;
  format?: ResponseFormat;
  required?: readonly SectionRule[];
  optional?: readonly SectionRule[];
  prohibited?: readonly string[];
  completion?: readonly string[];
  softTargetTokens?: number;
  hardCeilingTokens?: number;
  enforcement?: EnforcementPolicy;
};
export type ResponseGoalConfig = {
  defaults?: TaskTypePolicy;
  consumers?: Readonly<Record<string, { decision?: string }>>;
  taskTypes?: Readonly<Record<string, TaskTypePolicy>>;
};
export type ResponseGoalConfigSource = ResponseGoalConfig | undefined;
export type ResponseGoal = Readonly<{
  taskType: string;
  consumer: string;
  decision: string;
}>;
export type TokenCounter = (value: string) => number;
export type BuildContractOptions = Readonly<{ tokenCounter?: TokenCounter }>;
export type OutputContract = Readonly<{
  goal: ResponseGoal;
  format: ResponseFormat;
  required: readonly SectionRule[];
  optional: readonly SectionRule[];
  prohibited: readonly string[];
  completion: readonly string[];
  softTargetTokens?: number;
  hardCeilingTokens?: number;
  enforcement: Readonly<EnforcementPolicy>;
  tokenCounter: TokenCounter;
}>;
export type GoalSelector = (
  context: TaskContext,
  config: ResponseGoalConfig,
) => Result<ResponseGoal, EngineError>;
export type OutputValidator = (
  output: string,
  contract: OutputContract,
) => ValidationResult;
