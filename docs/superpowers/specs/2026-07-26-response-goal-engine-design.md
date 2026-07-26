# Response Goal Engine Design

## Purpose

The Response Goal Engine is a provider-independent TypeScript/Node.js library
that minimizes LLM output by defining what a response must achieve before
generation. It optimizes for the smallest sufficient response, rather than a
fixed token limit.

The engine determines the response consumer, decision, required evidence,
prohibited material, and completion rules. It neither calls an LLM nor uses
provider-specific APIs.

## Scope

V1 supports configurable task types and consumers; deterministic goal
selection; immutable output contracts; prompt augmentation; structured JSON and
fixed-heading Markdown validation; opt-in lenient free-text compatibility
validation; advisory soft token targets; and optional hard ceilings.

Out of scope are semantic duplicate detection, automatic inference from
conversation history, adaptive provider token budgets, response quality
scoring, multi-stage generation, and automatic contract learning.

## Architecture

The design uses a layered functional core:

```text
defaults + file config + programmatic overrides
                    |
                    v
          resolveResponseGoalConfig()
                    |
TaskContext --------+--> selectGoal()
                    |         |
                    |         v
                    +--> buildContract()
Base prompt ----------------> augmentPrompt()
Model output + contract ----> validateResponse()
```

The core is pure: it never reads files, environment variables, or provider SDK
state. Optional YAML and JSON adapters parse files, validate their data, and
produce the canonical in-memory configuration before calling the core.

The default API is functional. Advanced consumers can explicitly replace a
narrow component, such as a `GoalSelector` or `OutputValidator`, without a
class-based engine or dependency-injection framework.

## Configuration

`ResponseGoalConfig` is the canonical typed, in-memory configuration. Its
conceptual structure is:

```ts
type ResponseGoalConfig = {
  defaults?: GoalDefaults;
  consumers?: Record<string, ConsumerDefinition>;
  taskTypes?: Record<string, TaskTypePolicy>;
  enforcement?: EnforcementPolicy;
};
```

Configuration resolution has exactly this precedence:

1. Built-in defaults.
2. Optional YAML or JSON file configuration.
3. Programmatic overrides.

Object fields merge recursively. Arrays replace values inherited from an
earlier layer. A field may opt into additive behavior only when its
documentation explicitly says so; V1 defines no implicit additive arrays.

YAML and JSON adapters are optional and return typed parse or configuration
errors. Core APIs accept configuration objects only. Programmatic configuration
is validated at the API boundary.

## Goal selection

`selectGoal(context, config)` resolves a `ResponseGoal` containing the task
type, consumer, expected decision, and applicable policy key. `TaskContext`
may specify a task type and consumer explicitly. Absent values resolve through
configured defaults.

Selection is deterministic and never infers intent from task prose or LLM
output. If no task type, consumer, or applicable default can be resolved, the
function returns a stable typed selection error.

`GoalSelector` is a narrow extension interface. It receives the task context
and resolved config and returns either a response goal or the same typed,
machine-stable selection failure shape.

## Immutable output contracts

`buildContract(goal, config)` constructs a fully resolved, immutable
`OutputContract`. The contract owns its response format, so callers normally
invoke `validateResponse(output, contract)` with no separate format argument.

An output contract includes:

- Consumer and expected decision.
- `format`: `json`, `markdown`, or explicit opt-in `lenient-text`.
- Required and optional response sections.
- Prohibited content rules.
- Completion rules.
- Advisory `softTargetTokens`.
- Optional `hardCeilingTokens`.
- Enforcement policy.
- Token-counting strategy when a hard-ceiling check is enabled.

Contract construction rejects contradictions before generation. Examples include
required sections that are prohibited, headings that collide after
normalization, malformed completion rules, or an invalid token-limit policy.
These failures use stable typed construction errors. Contracts are deeply
immutable after construction.

## Prompt augmentation

`augmentPrompt(basePrompt, contract)` returns a new prompt containing the
original prompt verbatim plus a clearly delimited, provider-neutral response
contract block. The block directs the model to satisfy required evidence, omit
prohibited content, and stop at the configured completion condition.

Prompt augmentation does not truncate, mutate, or interpret the base prompt,
and depends on no provider SDK or request format.

## Validation

`validateResponse(output, contract)` never throws for model-output defects.
It returns a machine-stable `ValidationResult`:

```ts
type ValidationResult = {
  valid: boolean;
  complete: boolean;
  confidence: "high" | "reduced";
  errors: ValidationFinding[];
  warnings: ValidationFinding[];
};

type ValidationFinding = {
  code: ValidationReasonCode;
  message: string;
  location?: string;
};
```

`ValidationReasonCode` is a finite stable union. V1 includes
`MALFORMED_JSON`, `INVALID_FIELD_TYPE`, `MISSING_REQUIRED_SECTION`,
`EMPTY_REQUIRED_CONTENT`, `MISSING_COMPLETION_RULE`,
`PROHIBITED_CONTENT`, `UNKNOWN_MARKDOWN_HEADING`,
`SOFT_TARGET_EXCEEDED`, `HARD_CEILING_EXCEEDED`, and
`LENIENT_VALIDATION_USED`. The implementation may add further explicitly
documented codes without unstable free-text error identifiers.

The contract's enforcement policy determines whether malformed structured
output, missing required content, prohibited content, completion-rule failure,
and hard-ceiling violation are errors or warnings. The default policy treats
them as errors. A soft-target violation is warning-only by default.

### Canonical formats

For `json`, validation parses the response and checks configured fields,
types, and non-empty content deterministically. For `markdown`, validation
recognizes only the fixed headings specified by the contract and checks their
content. Both formats provide high confidence when validation passes.

`lenient-text` is an explicitly requested compatibility mode. It performs
only best-effort checks, returns reduced confidence, and includes
`LENIENT_VALIDATION_USED` in warnings. It never silently upgrades ambiguous
free text to a high-confidence canonical-format result.

### Tokens

Token counting is provider-independent. A contract either receives an injected
`TokenCounter` function or explicitly chooses a documented approximate counter
for V1. The engine never silently relies on a provider tokenizer.

Soft-target counts guide generation and generate warnings on excess. A hard
ceiling is optional safety protection, never a substitute for completion
rules, and is evaluated using the selected counter. The engine never truncates
a response; it reports the finding according to enforcement policy.

## Errors and boundaries

Configuration parsing and validation, goal selection, and contract construction
use typed, stable error results. These are boundary failures and are distinct
from model-output validation.

Malformed or otherwise defective model output is always represented by
`ValidationResult` findings, not exceptions. This makes validation safe to run
on arbitrary provider output.

## Testing

Unit tests will cover:

- Built-in, file, and programmatic configuration precedence.
- Recursive object merge and default array replacement behavior.
- YAML/JSON adapter parsing and invalid configuration errors.
- Configured and custom task types and consumers.
- Explicit/default goal selection and deterministic selection failures.
- Immutable, format-owning contract construction and contradictory contracts.
- Non-destructive, provider-neutral prompt augmentation.
- Passing and failing strict JSON validation.
- Passing and failing fixed-heading Markdown validation.
- Explicit lenient-text validation, warnings, and reduced confidence.
- Stable reason codes and error/warning enforcement variations.
- Advisory soft-target and optional hard-ceiling behavior using injected or
  explicitly approximate token counters.
- Non-throwing handling for malformed model output.

## Acceptance mapping

The design satisfies the requested functional criteria: response goals remain
independent from prompts; contracts and selection are deterministic; prompt
augmentation consumes contracts; consumers and task types are configurable;
completion rules, soft targets, and hard ceilings are supported; validation
detects missing requirements and reports completion; and the design is
provider-independent.

It satisfies the non-functional criteria through a pure TypeScript core,
configuration-driven behavior, explicit extension interfaces, no vendor API
dependencies, and isolated unit-testable functions.

