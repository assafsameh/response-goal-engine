import { describe, expect, it } from "vitest";
import type { ValidationReasonCode } from "../src/types.js";

describe("public types", () => {
  it("allows documented stable validation codes", () => {
    const code: ValidationReasonCode = "MALFORMED_JSON";
    expect(code).toBe("MALFORMED_JSON");
  });
});
