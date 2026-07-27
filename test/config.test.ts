import { describe, expect, it } from "vitest";
import {
  resolveResponseGoalConfig,
  validateResponseGoalConfig,
} from "../src/index.js";

describe("response goal configuration", () => {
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

  it("does not retain references from the source configuration", () => {
    const defaults = { defaults: { required: [{ key: "status" }] } };
    const result = resolveResponseGoalConfig(defaults, undefined, undefined);

    expect(result).toEqual({ ok: true, value: defaults });
    if (result.ok) {
      expect(result.value).not.toBe(defaults);
      expect(result.value.defaults?.required).not.toBe(defaults.defaults.required);
    }
  });

  it("returns INVALID_CONFIG for an empty required-section key", () => {
    expect(validateResponseGoalConfig({ defaults: { required: [{ key: "" }] } }))
      .toMatchObject({
        ok: false,
        error: {
          code: "INVALID_CONFIG",
          location: "defaults.required[0].key",
        },
      });
  });

  it("returns INVALID_CONFIG for invalid formats, token values, and duplicate keys", () => {
    expect(validateResponseGoalConfig({ defaults: { format: "xml" as never } }))
      .toMatchObject({
        ok: false,
        error: { code: "INVALID_CONFIG", location: "defaults.format" },
      });
    expect(validateResponseGoalConfig({ defaults: { softTargetTokens: 0 } }))
      .toMatchObject({
        ok: false,
        error: { code: "INVALID_CONFIG", location: "defaults.softTargetTokens" },
      });
    expect(
      validateResponseGoalConfig({
        defaults: { required: [{ key: "status" }, { key: "status" }] },
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_CONFIG", location: "defaults.required[1].key" },
    });
  });

  it("returns INVALID_CONFIG when a string-list policy contains a section rule", () => {
    expect(
      validateResponseGoalConfig({
        defaults: { completion: [{ key: "done" }] as never },
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_CONFIG", location: "defaults.completion[0]" },
    });
  });

  it.each(["NOT_A_REASON", "SOFT_TARGET_EXCEEDED"])(
    "returns INVALID_CONFIG for unsupported enforcement reason code %s",
    (reason) => {
      expect(
        validateResponseGoalConfig({
          defaults: { enforcement: { [reason]: "warning" } as never },
        }),
      ).toMatchObject({
        ok: false,
        error: {
          code: "INVALID_CONFIG",
          location: `defaults.enforcement.${reason}`,
        },
      });
    },
  );
});
