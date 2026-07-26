export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

export type EngineError = {
  code: "INVALID_CONFIG" | "GOAL_NOT_FOUND" | "CONTRADICTORY_CONTRACT";
  message: string;
  location?: string;
};
