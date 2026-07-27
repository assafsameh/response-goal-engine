import type {
  Enforcement,
  OutputContract,
  ValidationFinding,
  ValidationReasonCode,
  ValidationResult,
} from "./types.js";

export function validateLenientText(output: string, contract: OutputContract): ValidationResult {
  const errors: ValidationFinding[] = [];
  const warnings: ValidationFinding[] = [
    finding(
      "LENIENT_VALIDATION_USED",
      "Lenient text validation was used; validation confidence is reduced.",
    ),
  ];

  for (const rule of contract.required) {
    if (!output.toLocaleLowerCase().includes(rule.key.toLocaleLowerCase())) {
      addFinding(
        finding("MISSING_REQUIRED_SECTION", `Required key '${rule.key}' is missing.`, rule.key),
        errors,
        warnings,
        contract,
      );
    }
  }

  for (const rule of contract.completion) {
    if (!output.includes(rule)) {
      addFinding(
        finding("MISSING_COMPLETION_RULE", `Completion rule '${rule}' is not satisfied.`, rule),
        errors,
        warnings,
        contract,
      );
    }
  }
  for (const rule of contract.prohibited) {
    if (output.includes(rule)) {
      addFinding(
        finding("PROHIBITED_CONTENT", `Prohibited content '${rule}' was found.`, rule),
        errors,
        warnings,
        contract,
      );
    }
  }

  const tokens = contract.tokenCounter(output);
  if (contract.softTargetTokens !== undefined && tokens > contract.softTargetTokens) {
    warnings.push(finding(
      "SOFT_TARGET_EXCEEDED",
      `Response exceeds the advisory token target of ${contract.softTargetTokens}.`,
    ));
  }
  if (contract.hardCeilingTokens !== undefined && tokens > contract.hardCeilingTokens) {
    addFinding(
      finding(
        "HARD_CEILING_EXCEEDED",
        `Response exceeds the hard token ceiling of ${contract.hardCeilingTokens}.`,
      ),
      errors,
      warnings,
      contract,
    );
  }

  return {
    valid: errors.length === 0,
    complete: contract.completion.every((rule) => output.includes(rule)),
    confidence: "reduced",
    errors,
    warnings,
  };
}

function addFinding(
  value: ValidationFinding,
  errors: ValidationFinding[],
  warnings: ValidationFinding[],
  contract: OutputContract,
): void {
  (enforcementFor(value.code, contract) === "error" ? errors : warnings).push(value);
}

function enforcementFor(code: ValidationReasonCode, contract: OutputContract): Enforcement {
  if (code === "SOFT_TARGET_EXCEEDED") return "warning";
  return contract.enforcement[code as keyof typeof contract.enforcement] ?? "error";
}

function finding(code: ValidationReasonCode, message: string, location?: string): ValidationFinding {
  return location === undefined ? { code, message } : { code, message, location };
}
