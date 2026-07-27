import { describe, expect, it } from "vitest";
import { validateResponse } from "../src/index.js";
import type { OutputContract } from "../src/types.js";

const goal = { taskType: "review", consumer: "user", decision: "approve" };

const jsonContract: OutputContract = {
  goal,
  format: "json",
  required: [
    { key: "status", valueType: "string" },
    { key: "verification", valueType: "array" },
  ],
  optional: [],
  prohibited: ["speculation"],
  completion: ["approved"],
  softTargetTokens: 5,
  hardCeilingTokens: 12,
  enforcement: {},
  tokenCounter: (value) => value.trim() === "" ? 0 : value.trim().split(/\s+/u).length,
};

const markdownContract: OutputContract = {
  ...jsonContract,
  format: "markdown",
  required: [
    { key: "status", heading: "Status" },
    { key: "verification", heading: "Verification" },
  ],
  optional: [{ key: "risks", heading: "Risks" }],
  prohibited: [],
  completion: [],
  softTargetTokens: undefined,
  hardCeilingTokens: undefined,
};

describe("strict structured response validation", () => {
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

  it("ignores ATX-looking headings inside fenced Markdown code", () => {
    const output = [
      "## Status",
      "Complete",
      "",
      "## Verification",
      "```md",
      "## example heading",
      "```",
    ].join("\n");

    expect(validateResponse(output, markdownContract)).toMatchObject({
      valid: true, complete: true, confidence: "high", errors: [],
    });
  });

  it("reports missing and empty JSON fields without throwing", () => {
    const result = validateResponse('{"status":"","verification":[]}', jsonContract);

    expect(result.errors).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: "EMPTY_REQUIRED_CONTENT", location: "status" }),
      expect.objectContaining({ code: "EMPTY_REQUIRED_CONTENT", location: "verification" }),
    ]));
  });

  it("reports JSON field types using the configured type", () => {
    const result = validateResponse('{"status":true,"verification":[]}', jsonContract);

    expect(result.errors).toContainEqual(
      expect.objectContaining({ code: "INVALID_FIELD_TYPE", location: "status" }),
    );
  });

  it("validates the configured type of a present optional JSON field", () => {
    const result = validateResponse(
      '{"status":"approved","verification":["passed"],"notes":42}',
      { ...jsonContract, optional: [{ key: "notes", valueType: "string" }] },
    );

    expect(result.errors).toContainEqual(
      expect.objectContaining({
        code: "INVALID_FIELD_TYPE",
        message: "Field 'notes' must be a string.",
        location: "notes",
      }),
    );
  });

  it("validates non-empty content of a present optional JSON field", () => {
    const result = validateResponse(
      '{"status":"approved","verification":["passed"],"notes":""}',
      { ...jsonContract, optional: [{ key: "notes", valueType: "string" }] },
    );

    expect(result.errors).toContainEqual(
      expect.objectContaining({
        code: "EMPTY_REQUIRED_CONTENT",
        message: "Field 'notes' is empty.",
        location: "notes",
      }),
    );
  });

  it("rejects unknown Markdown headings and missing required headings", () => {
    const result = validateResponse("## Status\nComplete\n\n## Extra\nValue", markdownContract);

    expect(result.errors).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: "UNKNOWN_MARKDOWN_HEADING", location: "Extra" }),
      expect.objectContaining({ code: "MISSING_REQUIRED_SECTION", location: "Verification" }),
    ]));
  });

  it("classifies configured severe findings as warnings", () => {
    const result = validateResponse("{status:", {
      ...jsonContract,
      completion: [],
      enforcement: { MALFORMED_JSON: "warning" },
    });

    expect(result).toMatchObject({ valid: true, errors: [] });
    expect(result.warnings).toContainEqual(expect.objectContaining({ code: "MALFORMED_JSON" }));
  });

  it("checks completion and prohibited content against the raw output", () => {
    const result = validateResponse(
      '{"status":"Complete approved speculation","verification":["passed"]}',
      jsonContract,
    );

    expect(result.errors).toContainEqual(expect.objectContaining({ code: "PROHIBITED_CONTENT" }));
    expect(result.complete).toBe(true);
  });

  it("defaults soft target excess to a warning and hard ceiling excess to an error", () => {
    const result = validateResponse(
      '{"status":"approved one two three four five six seven eight nine ten eleven twelve","verification":["passed"]}',
      jsonContract,
    );

    expect(result.warnings).toContainEqual(expect.objectContaining({ code: "SOFT_TARGET_EXCEEDED" }));
    expect(result.errors).toContainEqual(expect.objectContaining({ code: "HARD_CEILING_EXCEEDED" }));
  });
});
