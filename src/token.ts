import type { TokenCounter } from "./types.js";

/**
 * Counts non-empty whitespace-delimited segments as an explicit, deterministic
 * token approximation. This deliberately does not use a provider tokenizer.
 */
export const approximateTokenCount: TokenCounter = (value) => {
  const trimmed = value.trim();
  return trimmed === "" ? 0 : trimmed.split(/\s+/u).length;
};
