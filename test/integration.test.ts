import { describe, expect, it } from "vitest";
import {
  augmentPrompt,
  buildContract,
  resolveResponseGoalConfig,
  selectGoal,
  validateResponse,
} from "../src/index.js";

describe("public functional API", () => {
  it("resolves config, builds a contract, augments a prompt, and validates output", () => {
    const config = resolveResponseGoalConfig({}, undefined, {
      taskTypes: {
        implementation: {
          consumer: "user",
          decision: "verify completion",
          format: "json",
          required: [{ key: "status", valueType: "string" }],
        },
      },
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
});
