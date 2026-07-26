import { describe, expect, it } from "vitest";
import {
  approximateTokenCount,
  augmentPrompt,
  type OutputContract,
} from "../src/index.js";

const contract: OutputContract = {
  goal: { taskType: "review", consumer: "maintainer", decision: "approve a release" },
  format: "markdown",
  required: [{ key: "summary", heading: "Summary", valueType: "string" }],
  optional: [],
  prohibited: ["speculation"],
  completion: ["State whether the release is approved."],
  softTargetTokens: 120,
  hardCeilingTokens: 180,
  enforcement: {},
  tokenCounter: approximateTokenCount,
};

describe("prompt augmentation", () => {
  it("preserves the base prompt verbatim and appends a delimited contract", () => {
    const basePrompt = "Answer the user.\n\nKeep this exact spacing.";
    const result = augmentPrompt(basePrompt, contract);

    expect(result.startsWith(basePrompt)).toBe(true);
    expect(result).toContain("BEGIN RESPONSE GOAL CONTRACT");
    expect(result).toContain("END RESPONSE GOAL CONTRACT");
    expect(result).toContain("Consumer: maintainer");
    expect(result).toContain("Decision: approve a release");
    expect(result).toContain("Format: markdown");
    expect(result).toContain("Required sections:");
    expect(result).toContain("Prohibited rules:");
    expect(result).toContain("Completion rules:");
    expect(result).toContain("Advisory token target: 120");
  });

  it("renders equal contracts into a stable provider-neutral block", () => {
    expect(augmentPrompt("Prompt", contract)).toBe(
      augmentPrompt("Prompt", { ...contract, required: [...contract.required] }),
    );
  });
});

describe("approximate token counting", () => {
  it("uses a documented deterministic whitespace-delimited approximation", () => {
    expect(approximateTokenCount("one two three four")).toBe(4);
    expect(approximateTokenCount("  one\n two\tthree  ")).toBe(3);
    expect(approximateTokenCount(" \n\t ")).toBe(0);
  });
});
