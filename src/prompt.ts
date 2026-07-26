import type { OutputContract, SectionRule } from "./types.js";

const BEGIN_DELIMITER = "--- BEGIN RESPONSE GOAL CONTRACT ---";
const END_DELIMITER = "--- END RESPONSE GOAL CONTRACT ---";

/**
 * Appends a provider-neutral response-goal contract without changing any text
 * in the caller's base prompt.
 */
export function augmentPrompt(basePrompt: string, contract: OutputContract): string {
  return `${basePrompt}\n\n${renderContract(contract)}`;
}

function renderContract(contract: OutputContract): string {
  return [
    BEGIN_DELIMITER,
    `Consumer: ${contract.goal.consumer}`,
    `Decision: ${contract.goal.decision}`,
    `Format: ${contract.format}`,
    "Required sections:",
    ...renderSectionRules(contract.required),
    "Prohibited rules:",
    ...renderRules(contract.prohibited),
    "Completion rules:",
    ...renderRules(contract.completion),
    `Advisory token target: ${contract.softTargetTokens ?? "none"}`,
    END_DELIMITER,
  ].join("\n");
}

function renderSectionRules(rules: readonly SectionRule[]): string[] {
  return rules.length === 0
    ? ["- none"]
    : rules.map((rule) => {
        const details = [rule.heading ? `heading: ${rule.heading}` : undefined,
          rule.valueType ? `type: ${rule.valueType}` : undefined].filter(Boolean);
        return `- ${rule.key}${details.length === 0 ? "" : ` (${details.join(", ")})`}`;
      });
}

function renderRules(rules: readonly string[]): string[] {
  return rules.length === 0 ? ["- none"] : rules.map((rule) => `- ${rule}`);
}
