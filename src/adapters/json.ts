import { readFile } from "node:fs/promises";
import { validateResponseGoalConfig } from "../config.js";
import type { EngineError, Result } from "../errors.js";
import type { ResponseGoalConfig } from "../types.js";

export async function loadJsonConfig(path: string): Promise<Result<ResponseGoalConfig, EngineError>> {
  try {
    const contents = await readFile(path, "utf8");
    return validateResponseGoalConfig(JSON.parse(contents) as ResponseGoalConfig);
  } catch {
    return invalidConfig(path);
  }
}

function invalidConfig(path: string): Result<never, EngineError> {
  return {
    ok: false,
    error: { code: "INVALID_CONFIG", message: "Unable to load JSON configuration.", location: path },
  };
}
