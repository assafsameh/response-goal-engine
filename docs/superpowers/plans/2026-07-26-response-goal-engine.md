# Response Goal Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a provider-independent TypeScript library that resolves response goals into immutable output contracts, augments prompts, and validates JSON, fixed-heading Markdown, or explicit lenient text output.

**Architecture:** A pure functional core owns configuration resolution, deterministic goal selection, contract construction, prompt augmentation, and validation. YAML/JSON file loading is isolated in adapters; all model-output defects become stable validation findings rather than exceptions.

**Tech Stack:** Node.js 20+, TypeScript 5+, Vitest, `yaml` package for optional YAML adapter support, npm.

## Global Constraints

- The core must not read files, environment variables, or provider SDK state.
- `ResponseGoalConfig` is the canonical in-memory configuration representation.
- Configuration precedence is built-in defaults, then file configuration, then programmatic overrides.
- Objects merge recursively; arrays replace inherited arrays unless explicitly documented as additive.
- JSON and fixed-heading Markdown are strict canonical formats; lenient free text is opt-in and returns reduced confidence plus a warning.
- The immutable `OutputContract` owns the response format; `validateResponse(output, contract)` accepts no independent format.
- Soft-token excess is warning-only by default; missing content, malformed structure, prohibited content, completion-rule failure, and hard-ceiling excess follow enforcement policy.
- Core token counting must be injected or explicitly approximate; it must never silently use a provider tokenizer.
- Configuration, selection, and construction failures use typed stable results; malformed model output produces `ValidationResult` findings and never throws.

---

## File structure

- `package.json`: package scripts and runtime/development dependencies.
- `tsconfig.json`: strict TypeScript compiler configuration.
- `src/types.ts`: all public domain types, stable reason codes, and extension interfaces.
- `src/errors.ts`: typed non-validation failure results and result helpers.
- `src/config.ts`: defaults, deep resolution, shape validation, and array replacement behavior.
- `src/goal.ts`: deterministic task-type and consumer selection.
- `src/contract.ts`: contradiction detection and deeply immutable contract construction.
- `src/prompt.ts`: non-destructive provider-neutral prompt contract block.
- `src/token.ts`: injected/approximate token counting.
- `src/validate.ts`: validation dispatcher and stable result aggregation.
- `src/validate-json.ts`: strict JSON parser and required-field validation.
- `src/validate-markdown.ts`: fixed-heading Markdown parser and validation.
- `src/validate-lenient.ts`: explicit compatibility validator.
- `src/adapters/json.ts`: JSON file adapter outside the core.
- `src/adapters/yaml.ts`: YAML file adapter outside the core.
- `src/index.ts`: public functional API exports.
- `test/*.test.ts`: focused unit and integration coverage.
- `README.md`: installation, functional usage, formats, configuration and extension examples.

## Public interfaces established in Task 1

```ts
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

export type EnforcementPolicy = Partial<Record<
  Exclude<ValidationReasonCode, "SOFT_TARGET_EXCEEDED" | "LENIENT_VALIDATION_USED">,
  Enforcement
>>;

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

export type ResponseGoal = Readonly<{
  taskType: string;
  consumer: string;
  decision: string;
}>;

export type TokenCounter = (value: string) => number;

export type BuildContractOptions = {
  tokenCounter?: TokenCounter;
};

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
```

### Task 1: Bootstrap the package and public domain types

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `src/types.ts`
- Create: `src/errors.ts`
- Create: `src/index.ts`
- Create: `test/types.test.ts`

**Interfaces:**
- Produces all public type names shown in “Public interfaces established in Task 1”.
- Produces `Result<T, E> = { ok: true; value: T } | { ok: false; error: E }`.
- Produces `EngineError = { code: "INVALID_CONFIG" | "GOAL_NOT_FOUND" | "CONTRADICTORY_CONTRACT"; message: string; location?: string }`.

- [ ] **Step 1: Write the failing public-type test**

```ts
import { describe, expect, it } from "vitest";
import type { ValidationReasonCode } from "../src/types.js";

describe("public types", () => {
  it("allows documented stable validation codes", () => {
    const code: ValidationReasonCode = "MALFORMED_JSON";
    expect(code).toBe("MALFORMED_JSON");
  });
});
```

- [ ] **Step 2: Run the test to verify the package is not yet configured**

Run: `npm test -- --run test/types.test.ts`

Expected: FAIL because `package.json`, Vitest, and `src/types.ts` do not exist.

- [ ] **Step 3: Add package configuration and the public types**

Create `package.json` with `type: "module"`, scripts `test: "vitest"`, `test:run: "vitest run"`, and `build: "tsc -p tsconfig.json"`; add `typescript` and `vitest` as development dependencies. Create strict `tsconfig.json` targeting ES2022 with declaration output. Implement the exact types above in `src/types.ts`, plus `Result` and `EngineError` in `src/errors.ts`.

- [ ] **Step 4: Install declared dependencies**

Run: `npm install`

Expected: the lockfile is created and the declared TypeScript and Vitest dependencies are available locally.

- [ ] **Step 5: Run the type test and compiler**

Run: `npm test -- --run test/types.test.ts && npm run build`

Expected: PASS, with strict compilation and generated declarations.

- [ ] **Step 6: Commit the bootstrap**

```bash
git add package.json package-lock.json tsconfig.json src/types.ts src/errors.ts test/types.test.ts
git commit -m "chore: bootstrap response goal engine"
```

### Task 2: Implement config resolution and boundary validation

**Files:**
- Create: `src/config.ts`
- Create: `test/config.test.ts`
- Modify: `src/types.ts`
- Modify: `src/index.ts`

**Interfaces:**
- Consumes: `ResponseGoalConfig`, `Result`, and `EngineError`.
- Produces: `resolveResponseGoalConfig(defaults, fileConfig, overrides): Result<ResponseGoalConfig, EngineError>`.
- Produces: `validateResponseGoalConfig(config): Result<ResponseGoalConfig, EngineError>`.

- [ ] **Step 1: Write failing precedence, merge, and validation tests**

```ts
it("merges objects while replacing arrays from later configuration", () => {
  const result = resolveResponseGoalConfig(
    { defaults: { required: [{ key: "status" }] } },
    { defaults: { softTargetTokens: 500 } },
    { defaults: { required: [{ key: "verification" }] } },
  );
  expect(result).toEqual({
    ok: true,
    value: {
      defaults: {
        required: [{ key: "verification" }],
        softTargetTokens: 500,
      },
    },
  });
});

it("returns INVALID_CONFIG for an empty required-section key", () => {
  expect(validateResponseGoalConfig({ defaults: { required: [{ key: "" }] } }))
    .toMatchObject({ ok: false, error: { code: "INVALID_CONFIG" } });
});
```

- [ ] **Step 2: Run the config tests to verify they fail**

Run: `npm test -- --run test/config.test.ts`

Expected: FAIL because `src/config.ts` and its exports do not exist.

- [ ] **Step 3: Implement deterministic merge and validation**

Implement a recursive merge for plain objects only. When both values are arrays, clone and replace the earlier array. Deep-clone returned structures, validate non-empty identifiers, positive finite token values, known formats, and unique required section keys. Return `INVALID_CONFIG` with a stable location instead of throwing.

- [ ] **Step 4: Run config tests and full typecheck**

Run: `npm test -- --run test/config.test.ts && npm run build`

Expected: PASS.

- [ ] **Step 5: Commit configuration resolution**

```bash
git add src/config.ts src/types.ts src/index.ts test/config.test.ts
git commit -m "feat: resolve response goal configuration"
```

### Task 3: Implement deterministic goal selection and immutable contract construction

**Files:**
- Create: `src/goal.ts`
- Create: `src/contract.ts`
- Create: `test/goal-contract.test.ts`
- Modify: `src/types.ts`
- Modify: `src/index.ts`

**Interfaces:**
- Consumes: `TaskContext`, `ResponseGoalConfig`, `ResponseGoal`, `OutputContract`, and `TokenCounter`.
- Produces: `selectGoal(context, config): Result<ResponseGoal, EngineError>`.
- Produces: `buildContract(goal, config, options?: BuildContractOptions): Result<OutputContract, EngineError>`.

- [ ] **Step 1: Write failing selector and contradiction tests**

```ts
it("selects explicit task type and consumer without inference", () => {
  expect(selectGoal(
    { taskType: "implementation", consumer: "user" },
    { taskTypes: { implementation: { decision: "verify completion" } } },
  )).toEqual({ ok: true, value: {
    taskType: "implementation", consumer: "user", decision: "verify completion",
  }});
});

it("rejects a required section listed as prohibited", () => {
  const goal = { taskType: "review", consumer: "user", decision: "decide" };
  expect(buildContract(goal, {
    taskTypes: { review: { required: [{ key: "findings" }], prohibited: ["findings"] } },
  })).toMatchObject({ ok: false, error: { code: "CONTRADICTORY_CONTRACT" } });
});
```

- [ ] **Step 2: Run the goal/contract tests to verify failure**

Run: `npm test -- --run test/goal-contract.test.ts`

Expected: FAIL because selection and contract modules do not exist.

- [ ] **Step 3: Implement selection, construction, and deep immutability**

Select explicit context fields first, then the matching task policy and config defaults; return `GOAL_NOT_FOUND` if task type, consumer, or decision cannot resolve. Build the format-owning contract from policy/default values, reject duplicate normalized Markdown headings and required/prohibited overlaps, install a default approximate counter only when no caller counter is supplied, and recursively freeze every returned object and array.

- [ ] **Step 4: Run targeted and full tests**

Run: `npm test -- --run test/goal-contract.test.ts && npm run build`

Expected: PASS, including an assertion that attempts to mutate contract arrays fail.

- [ ] **Step 5: Commit goal and contract core**

```bash
git add src/goal.ts src/contract.ts src/types.ts src/index.ts test/goal-contract.test.ts
git commit -m "feat: add deterministic goals and contracts"
```

### Task 4: Implement provider-neutral prompt augmentation and token counting

**Files:**
- Create: `src/prompt.ts`
- Create: `src/token.ts`
- Create: `test/prompt-token.test.ts`
- Modify: `src/index.ts`

**Interfaces:**
- Consumes: `OutputContract` and `TokenCounter`.
- Produces: `augmentPrompt(basePrompt: string, contract: OutputContract): string`.
- Produces: `approximateTokenCount(value: string): number`.

- [ ] **Step 1: Write failing prompt and token tests**

```ts
it("preserves the base prompt verbatim and appends a delimited contract", () => {
  const result = augmentPrompt("Answer the user.", contract);
  expect(result.startsWith("Answer the user.")).toBe(true);
  expect(result).toContain("BEGIN RESPONSE GOAL CONTRACT");
  expect(result).toContain("END RESPONSE GOAL CONTRACT");
});

it("uses a documented deterministic approximate token count", () => {
  expect(approximateTokenCount("one two three four")).toBe(4);
});
```

- [ ] **Step 2: Run the prompt/token tests to verify failure**

Run: `npm test -- --run test/prompt-token.test.ts`

Expected: FAIL because prompt and token modules do not exist.

- [ ] **Step 3: Implement augmentation and approximate counting**

Implement whitespace-delimited approximate token counting with an explicit documentation comment. Render a stable contract block with consumer, decision, format, required sections, prohibited rules, completion rules, and advisory target; append it after the original prompt with delimiter lines and no base-prompt mutation.

- [ ] **Step 4: Run prompt/token tests**

Run: `npm test -- --run test/prompt-token.test.ts && npm run build`

Expected: PASS.

- [ ] **Step 5: Commit prompt support**

```bash
git add src/prompt.ts src/token.ts src/index.ts test/prompt-token.test.ts
git commit -m "feat: augment prompts with response contracts"
```

### Task 5: Implement strict JSON and fixed-heading Markdown validation

**Files:**
- Create: `src/validate-json.ts`
- Create: `src/validate-markdown.ts`
- Create: `src/validate.ts`
- Create: `test/validate-structured.test.ts`
- Modify: `src/index.ts`

**Interfaces:**
- Consumes: `OutputContract`, `ValidationFinding`, `ValidationResult`, and `OutputValidator`.
- Produces: `validateResponse(output: string, contract: OutputContract): ValidationResult`.
- Produces: `validateJsonResponse(output: string, contract: OutputContract): ValidationFinding[]`.
- Produces: `validateMarkdownResponse(output: string, contract: OutputContract): ValidationFinding[]`.

- [ ] **Step 1: Write failing JSON and Markdown cases**

```ts
it("reports malformed JSON as a stable validation error", () => {
  expect(validateResponse("{status:", jsonContract).errors)
    .toContainEqual(expect.objectContaining({ code: "MALFORMED_JSON" }));
});

it("accepts configured fixed Markdown headings with non-empty content", () => {
  const output = "## Status\nComplete\n\n## Verification\nTests passed";
  expect(validateResponse(output, markdownContract)).toMatchObject({
    valid: true, complete: true, confidence: "high", errors: [],
  });
});
```

- [ ] **Step 2: Run structured validator tests to verify failure**

Run: `npm test -- --run test/validate-structured.test.ts`

Expected: FAIL because validation modules do not exist.

- [ ] **Step 3: Implement format dispatch and strict validators**

For JSON, parse once; emit `MALFORMED_JSON` on parse failure, then validate required keys, configured types, and non-empty values. For Markdown, parse only ATX headings matching configured normalized headings, reject unknown headings with `UNKNOWN_MARKDOWN_HEADING`, and emit required/missing/empty findings. Apply completion-rule checks, prohibited substring checks, soft-target warnings, and hard-ceiling findings. Classify each finding via the contract enforcement policy, defaulting specified severe codes to errors and soft target to warning. Never throw for output contents.

- [ ] **Step 4: Run structured validator tests and full suite**

Run: `npm test -- --run test/validate-structured.test.ts && npm run test:run && npm run build`

Expected: PASS, including error/warning separation and `valid`/ `complete` values.

- [ ] **Step 5: Commit strict validation**

```bash
git add src/validate-json.ts src/validate-markdown.ts src/validate.ts src/index.ts test/validate-structured.test.ts
git commit -m "feat: validate structured response contracts"
```

### Task 6: Add explicit lenient validation and optional file adapters

**Files:**
- Create: `src/validate-lenient.ts`
- Create: `src/adapters/json.ts`
- Create: `src/adapters/yaml.ts`
- Create: `test/lenient-adapters.test.ts`
- Modify: `package.json`
- Modify: `src/index.ts`

**Interfaces:**
- Consumes: `ResponseGoalConfig`, `Result`, `EngineError`, and `OutputContract`.
- Produces: `validateLenientText(output: string, contract: OutputContract): ValidationResult`.
- Produces: `loadJsonConfig(path: string): Promise<Result<ResponseGoalConfig, EngineError>>`.
- Produces: `loadYamlConfig(path: string): Promise<Result<ResponseGoalConfig, EngineError>>`.

- [ ] **Step 1: Write failing compatibility and adapter tests**

```ts
it("marks lenient validation as reduced confidence with a compatibility warning", () => {
  expect(validateResponse("status complete", lenientContract)).toMatchObject({
    confidence: "reduced",
    warnings: [expect.objectContaining({ code: "LENIENT_VALIDATION_USED" })],
  });
});

it("loads valid JSON into the same canonical config representation", async () => {
  await expect(loadJsonConfig(fixturePath)).resolves.toEqual({
    ok: true,
    value: { defaults: { softTargetTokens: 500 } },
  });
});
```

- [ ] **Step 2: Run lenient/adapter tests to verify failure**

Run: `npm test -- --run test/lenient-adapters.test.ts`

Expected: FAIL because lenient validation and adapter modules do not exist.

- [ ] **Step 3: Implement compatibility mode and adapters**

Add `yaml` as a runtime dependency. Lenient validation performs only explicit best-effort required-key text checks, always adds `LENIENT_VALIDATION_USED`, and sets confidence to `reduced`. Implement JSON/YAML adapters with Node file APIs only in adapter files; parse file contents, pass parsed data through `validateResponseGoalConfig`, and map file/parse errors to `INVALID_CONFIG` result values. Do not import adapters from any core module.

- [ ] **Step 4: Run adapter tests and full suite**

Run: `npm test -- --run test/lenient-adapters.test.ts && npm run test:run && npm run build`

Expected: PASS.

- [ ] **Step 5: Commit adapters and compatibility validation**

```bash
git add package.json package-lock.json src/validate-lenient.ts src/adapters/json.ts src/adapters/yaml.ts src/index.ts test/lenient-adapters.test.ts
git commit -m "feat: add config adapters and lenient validation"
```

### Task 7: Final integration API and documentation

**Files:**
- Create: `test/integration.test.ts`
- Create: `README.md`
- Modify: `src/index.ts`

**Interfaces:**
- Consumes: every public function and type from prior tasks.
- Produces a single public entry point exporting core functions, extension types, and opt-in adapters without making adapters core dependencies.

- [ ] **Step 1: Write a failing end-to-end functional API test**

```ts
it("resolves config, builds a contract, augments a prompt, and validates output", () => {
  const config = resolveResponseGoalConfig({}, undefined, {
    taskTypes: { implementation: {
      consumer: "user",
      decision: "verify completion",
      format: "json",
      required: [{ key: "status", valueType: "string" }],
    }},
  });
  if (!config.ok) throw new Error(config.error.message);
  const goal = selectGoal({ taskType: "implementation" }, config.value);
  if (!goal.ok) throw new Error(goal.error.message);
  const contract = buildContract(goal.value, config.value);
  if (!contract.ok) throw new Error(contract.error.message);

  expect(augmentPrompt("Implement the change.", contract.value))
    .toContain("BEGIN RESPONSE GOAL CONTRACT");
  expect(validateResponse('{"status":"complete"}', contract.value).valid).toBe(true);
});
```

- [ ] **Step 2: Run the integration test to verify exports are incomplete**

Run: `npm test -- --run test/integration.test.ts`

Expected: FAIL until all functions are re-exported from `src/index.ts`.

- [ ] **Step 3: Export the complete API and write README examples**

Export all types, typed result errors, pure core functions, token counter, validator extension type, and adapters. Write README sections for installation; canonical functional flow; config precedence and array replacement; JSON/Markdown/lenient format behavior; enforcement policy; token counter injection; and a custom `GoalSelector`/ `OutputValidator` example. State explicitly that the library is provider-independent and never truncates output.

- [ ] **Step 4: Run complete verification**

Run: `npm run test:run && npm run build`

Expected: all tests PASS and declaration generation completes successfully.

- [ ] **Step 5: Commit integration and documentation**

```bash
git add src/index.ts README.md test/integration.test.ts
git commit -m "docs: document response goal engine API"
```
