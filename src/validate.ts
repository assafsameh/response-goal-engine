import { validateJsonResponse } from "./validate-json.js";
import { validateLenientText } from "./validate-lenient.js";
import { validateMarkdownResponse } from "./validate-markdown.js";
import type {
  Enforcement,
  OutputContract,
  ValidationFinding,
  ValidationReasonCode,
  ValidationResult,
} from "./types.js";

export function validateResponse(output: string, contract: OutputContract): ValidationResult {
  if (contract.format === "lenient-text") return validateLenientText(output, contract);

  const findings = [
    ...validateStructuredResponse(output, contract),
    ...validateCommonRules(output, contract),
  ];
  const errors: ValidationFinding[] = [];
  const warnings: ValidationFinding[] = [];
  for (const finding of findings) {
    (enforcementFor(finding.code, contract) === "error" ? errors : warnings).push(finding);
  }

  return {
    valid: errors.length === 0,
    complete: contract.completion.every((rule) => output.includes(rule)),
    confidence: "high",
    errors,
    warnings,
  };
}

function validateStructuredResponse(output: string, contract: OutputContract): ValidationFinding[] {
  if (contract.format === "json") return validateJsonResponse(output, contract);
  if (contract.format === "markdown") return validateMarkdownResponse(output, contract);
  return [];
}

function validateCommonRules(output: string, contract: OutputContract): ValidationFinding[] {
  const findings: ValidationFinding[] = [];
  for (const rule of contract.completion) {
    if (!output.includes(rule)) {
      findings.push(finding("MISSING_COMPLETION_RULE", `Completion rule '${rule}' is not satisfied.`, rule));
    }
  }
  for (const rule of contract.prohibited) {
    if (output.includes(rule)) {
      findings.push(finding("PROHIBITED_CONTENT", `Prohibited content '${rule}' was found.`, rule));
    }
  }

  const tokens = contract.tokenCounter(output);
  if (contract.softTargetTokens !== undefined && tokens > contract.softTargetTokens) {
    findings.push(finding(
      "SOFT_TARGET_EXCEEDED",
      `Response exceeds the advisory token target of ${contract.softTargetTokens}.`,
    ));
  }
  if (contract.hardCeilingTokens !== undefined && tokens > contract.hardCeilingTokens) {
    findings.push(finding(
      "HARD_CEILING_EXCEEDED",
      `Response exceeds the hard token ceiling of ${contract.hardCeilingTokens}.`,
    ));
  }
  return findings;
}

function enforcementFor(code: ValidationReasonCode, contract: OutputContract): Enforcement {
  if (code === "SOFT_TARGET_EXCEEDED") return "warning";
  return contract.enforcement[code as keyof typeof contract.enforcement] ?? "error";
}

function finding(code: ValidationReasonCode, message: string, location?: string): ValidationFinding {
  return location === undefined ? { code, message } : { code, message, location };
}
