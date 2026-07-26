import type { OutputContract, SectionRule, ValidationFinding } from "./types.js";

type MarkdownSection = { heading: string; content: string[] };

export function validateMarkdownResponse(output: string, contract: OutputContract): ValidationFinding[] {
  const rules = new Map<string, SectionRule>();
  for (const rule of [...contract.required, ...contract.optional]) {
    rules.set(normalizeHeading(rule.heading ?? rule.key), rule);
  }

  const sections = parseSections(output);
  const findings: ValidationFinding[] = [];
  const contentByHeading = new Map<string, string[]>();

  for (const section of sections) {
    const normalized = normalizeHeading(section.heading);
    if (!rules.has(normalized)) {
      findings.push(finding(
        "UNKNOWN_MARKDOWN_HEADING",
        `Markdown heading '${section.heading}' is not configured.`,
        section.heading,
      ));
      continue;
    }
    const content = contentByHeading.get(normalized) ?? [];
    content.push(...section.content);
    contentByHeading.set(normalized, content);
  }

  for (const rule of contract.required) {
    const heading = rule.heading ?? rule.key;
    const content = contentByHeading.get(normalizeHeading(heading));
    if (content === undefined) {
      findings.push(finding("MISSING_REQUIRED_SECTION", `Required heading '${heading}' is missing.`, heading));
    } else if (content.join("\n").trim() === "") {
      findings.push(finding("EMPTY_REQUIRED_CONTENT", `Required heading '${heading}' is empty.`, heading));
    }
  }
  return findings;
}

function parseSections(output: string): MarkdownSection[] {
  const sections: MarkdownSection[] = [];
  let current: MarkdownSection | undefined;
  for (const line of output.split(/\r?\n/u)) {
    const heading = parseAtxHeading(line);
    if (heading !== undefined) {
      current = { heading, content: [] };
      sections.push(current);
    } else if (current !== undefined) {
      current.content.push(line);
    }
  }
  return sections;
}

function parseAtxHeading(line: string): string | undefined {
  const match = /^[ \t]{0,3}#{1,6}[ \t]+(.+?)[ \t]*$/u.exec(line);
  if (match === null) return undefined;
  return match[1].replace(/[ \t]+#+[ \t]*$/u, "").trim();
}

function normalizeHeading(value: string): string {
  return value.trim().replace(/^#+\s*/u, "").replace(/\s+/gu, " ").toLowerCase();
}

function finding(code: ValidationFinding["code"], message: string, location?: string): ValidationFinding {
  return location === undefined ? { code, message } : { code, message, location };
}
