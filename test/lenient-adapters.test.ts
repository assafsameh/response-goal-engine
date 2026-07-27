import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as coreApi from "../src/index.js";
import { loadJsonConfig } from "../src/adapters/json.js";
import { loadYamlConfig } from "../src/adapters/yaml.js";
import { validateResponse } from "../src/index.js";
import type { OutputContract } from "../src/types.js";

const goal = { taskType: "review", consumer: "user", decision: "approve" };
const lenientContract: OutputContract = {
  goal,
  format: "lenient-text",
  required: [{ key: "status" }, { key: "verification" }],
  optional: [],
  prohibited: [],
  completion: [],
  enforcement: {},
  tokenCounter: () => 0,
};

describe("explicit lenient validation", () => {
  it("marks lenient validation as reduced confidence with a compatibility warning", () => {
    expect(validateResponse("status complete; verification passed", lenientContract)).toMatchObject({
      valid: true,
      confidence: "reduced",
      warnings: [expect.objectContaining({ code: "LENIENT_VALIDATION_USED" })],
    });
  });

  it("reports a required key that is absent from lenient text", () => {
    expect(validateResponse("status complete", lenientContract).errors).toContainEqual(
      expect.objectContaining({ code: "MISSING_REQUIRED_SECTION", location: "verification" }),
    );
  });
});

describe("configuration file adapters", () => {
  it("keeps optional adapters out of the core entry point", () => {
    expect(coreApi).not.toHaveProperty("loadJsonConfig");
    expect(coreApi).not.toHaveProperty("loadYamlConfig");
  });

  it("loads valid JSON into the same canonical config representation", async () => {
    const fixturePath = await writeFixture("config.json", '{"defaults":{"softTargetTokens":500}}');

    await expect(loadJsonConfig(fixturePath)).resolves.toEqual({
      ok: true,
      value: { defaults: { softTargetTokens: 500 } },
    });
  });

  it("loads valid YAML into the same canonical config representation", async () => {
    const fixturePath = await writeFixture("config.yaml", "defaults:\n  softTargetTokens: 500\n");

    await expect(loadYamlConfig(fixturePath)).resolves.toEqual({
      ok: true,
      value: { defaults: { softTargetTokens: 500 } },
    });
  });

  it("maps JSON file and parse failures to INVALID_CONFIG", async () => {
    const fixturePath = await writeFixture("invalid.json", "{");

    await expect(loadJsonConfig(fixturePath)).resolves.toMatchObject({
      ok: false,
      error: { code: "INVALID_CONFIG" },
    });
    await expect(loadJsonConfig(join(tmpdir(), "response-goal-engine-missing.json"))).resolves.toMatchObject({
      ok: false,
      error: { code: "INVALID_CONFIG" },
    });
  });

  it("maps YAML parse and schema failures to INVALID_CONFIG", async () => {
    const parseFailurePath = await writeFixture("invalid.yaml", "defaults: [");
    const schemaFailurePath = await writeFixture("schema-invalid.yaml", "defaults: 42\n");

    await expect(loadYamlConfig(parseFailurePath)).resolves.toMatchObject({
      ok: false,
      error: { code: "INVALID_CONFIG" },
    });
    await expect(loadYamlConfig(schemaFailurePath)).resolves.toMatchObject({
      ok: false,
      error: { code: "INVALID_CONFIG" },
    });
  });
});

async function writeFixture(name: string, contents: string): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "response-goal-engine-"));
  const fixturePath = join(directory, name);
  await writeFile(fixturePath, contents, "utf8");
  return fixturePath;
}
