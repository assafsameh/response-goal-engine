import { describe, expect, it } from "vitest";
import { buildContract, selectGoal } from "../src/index.js";

describe("deterministic goal selection", () => {
  it("selects explicit task type and consumer without inference", () => {
    expect(
      selectGoal(
        { taskType: "implementation", consumer: "user" },
        { taskTypes: { implementation: { decision: "verify completion" } } },
      ),
    ).toEqual({
      ok: true,
      value: {
        taskType: "implementation",
        consumer: "user",
        decision: "verify completion",
      },
    });
  });

  it("uses only declared policy defaults when a context field is absent", () => {
    expect(
      selectGoal(
        { taskType: "review" },
        {
          defaults: { consumer: "team", decision: "summarize" },
          taskTypes: { review: { decision: "decide" } },
        },
      ),
    ).toEqual({
      ok: true,
      value: { taskType: "review", consumer: "team", decision: "decide" },
    });
  });

  it("returns GOAL_NOT_FOUND when a goal field cannot be resolved", () => {
    expect(selectGoal({}, { defaults: { consumer: "user", decision: "decide" } }))
      .toMatchObject({ ok: false, error: { code: "GOAL_NOT_FOUND" } });
  });
});

describe("immutable output contracts", () => {
  const goal = { taskType: "review", consumer: "user", decision: "decide" };

  it("rejects a required section listed as prohibited", () => {
    expect(
      buildContract(goal, {
        taskTypes: {
          review: { required: [{ key: "findings" }], prohibited: ["findings"] },
        },
      }),
    ).toMatchObject({ ok: false, error: { code: "CONTRADICTORY_CONTRACT" } });
  });

  it("rejects a required heading listed as prohibited after normalization", () => {
    expect(
      buildContract(goal, {
        taskTypes: {
          review: {
            required: [{ key: "summary", heading: "## Findings" }],
            prohibited: ["  findings  "],
          },
        },
      }),
    ).toMatchObject({ ok: false, error: { code: "CONTRADICTORY_CONTRACT" } });
  });

  it("rejects duplicate normalized Markdown headings", () => {
    expect(
      buildContract(goal, {
        taskTypes: {
          review: {
            required: [
              { key: "findings", heading: "## Findings" },
              { key: "risks", heading: "findings" },
            ],
          },
        },
      }),
    ).toMatchObject({ ok: false, error: { code: "CONTRADICTORY_CONTRACT" } });
  });

  it("rejects a fully merged soft token target above the hard ceiling", () => {
    expect(
      buildContract(goal, {
        defaults: { softTargetTokens: 200 },
        taskTypes: { review: { hardCeilingTokens: 100 } },
      }),
    ).toMatchObject({ ok: false, error: { code: "CONTRADICTORY_CONTRACT" } });
  });

  it("builds a deeply frozen format-owned contract with an approximate default counter", () => {
    const result = buildContract(goal, {
      defaults: { format: "markdown", required: [{ key: "summary", heading: "Summary" }] },
      taskTypes: { review: { optional: [{ key: "findings" }] } },
    });

    expect(result).toMatchObject({ ok: true, value: { format: "markdown" } });
    if (!result.ok) return;

    expect(result.value.tokenCounter("one two three")).toBe(3);
    expect(Object.isFrozen(result.value)).toBe(true);
    expect(Object.isFrozen(result.value.required)).toBe(true);
    expect(Object.isFrozen(result.value.required[0])).toBe(true);
    expect(() => (result.value.required as { key: string }[]).push({ key: "extra" })).toThrow();
    expect(() => { (result.value.required[0] as { key: string }).key = "changed"; }).toThrow();
  });

  it("preserves a caller-provided token counter", () => {
    const tokenCounter = (value: string) => value.length;
    const result = buildContract(goal, { taskTypes: { review: {} } }, { tokenCounter });

    expect(result).toMatchObject({ ok: true });
    if (result.ok) expect(result.value.tokenCounter).toBe(tokenCounter);
  });
});
