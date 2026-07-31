# Release Readiness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the package ready for a manual public npm release without publishing or tagging it.

**Architecture:** Keep release behavior declarative. `package.json` defines the npm tarball and pre-publish build; a root MIT license defines reuse terms; and one credential-free GitHub Actions workflow verifies the locked dependency install, tests, and build on Node 22 and 24.

**Tech Stack:** npm, TypeScript, Vitest, GitHub Actions, Node.js 22 and 24.

## Global Constraints

- Use the MIT license.
- Do not run `npm publish`, create a git tag, create a GitHub release, or add credentials.
- Keep API and runtime behavior unchanged.
- The npm tarball must include only `dist/`, `README.md`, `LICENSE`, and `package.json`.
- CI must run `npm ci`, `npm run test:run`, and `npm run build` on pushes and pull requests.

---

## File Structure

- Create: `LICENSE` — MIT license text.
- Create: `.github/workflows/ci.yml` — public CI matrix with no publishing permissions or secrets.
- Create: `test/release-readiness.test.ts` — assertions over package manifest release configuration.
- Modify: `package.json` — public package metadata, npm file allowlist, and `prepublishOnly` build hook.
- Modify: `README.md` — mention license and the supported Node baseline.

### Task 1: Define and test package publication metadata

**Files:**
- Create: `test/release-readiness.test.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: `package.json` as the npm package manifest.
- Produces: a public package manifest that declares its license, repository URLs, tarball allowlist, and build-before-publish command.

- [ ] **Step 1: Write the failing manifest test**

```ts
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

describe("release manifest", () => {
  it("declares the public package and its publishable contents", () => {
    expect(manifest.private).toBeUndefined();
    expect(manifest.license).toBe("MIT");
    expect(manifest.repository.url).toBe("git+https://github.com/assafsameh/response-goal-engine.git");
    expect(manifest.files).toEqual(["dist", "README.md", "LICENSE"]);
    expect(manifest.scripts.prepublishOnly).toBe("npm run build");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run test/release-readiness.test.ts`

Expected: FAIL because `private` is still set and the public metadata fields are absent.

- [ ] **Step 3: Add the minimal manifest fields**

Update `package.json` to remove `private`, then add:

```json
"description": "Provider-independent response contracts for AI-assisted work.",
"license": "MIT",
"repository": {
  "type": "git",
  "url": "git+https://github.com/assafsameh/response-goal-engine.git"
},
"bugs": {
  "url": "https://github.com/assafsameh/response-goal-engine/issues"
},
"homepage": "https://github.com/assafsameh/response-goal-engine#readme",
"keywords": ["ai", "response-contracts", "validation", "typescript"],
"files": ["dist", "README.md", "LICENSE"],
"prepublishOnly": "npm run build"
```

Put `prepublishOnly` inside `scripts`; retain every existing export, dependency, and script.

- [ ] **Step 4: Run the targeted test to verify it passes**

Run: `npx vitest run test/release-readiness.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit the manifest task**

```bash
git add package.json test/release-readiness.test.ts
git commit -m "chore: add public package metadata"
```

### Task 2: Add the MIT license and document the release baseline

**Files:**
- Create: `LICENSE`
- Modify: `README.md`

**Interfaces:**
- Consumes: `package.json` license value `MIT` from Task 1.
- Produces: a repository-visible MIT license and README release information that matches the manifest.

- [ ] **Step 1: Add the MIT license file**

Create `LICENSE` using the standard MIT text with copyright line:

```text
Copyright (c) 2026 Assaf Sameh
```

- [ ] **Step 2: Add a concise README footer**

Append this section to `README.md`:

```markdown
## License

MIT. See [LICENSE](LICENSE).
```

- [ ] **Step 3: Inspect package contents without publishing**

Run: `npm pack --dry-run`

Expected: output lists `dist/`, `README.md`, `LICENSE`, and `package.json`, and does not list `src/` or `test/`.

- [ ] **Step 4: Commit the license and docs task**

```bash
git add LICENSE README.md
git commit -m "docs: add MIT license information"
```

### Task 3: Add CI verification for supported Node releases

**Files:**
- Create: `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: package scripts `test:run` and `build`.
- Produces: CI jobs for Node 22 and Node 24 on `push` and `pull_request` events.

- [ ] **Step 1: Create the workflow**

```yaml
name: CI

on:
  push:
  pull_request:

permissions:
  contents: read

jobs:
  test:
    runs-on: ubuntu-latest
    strategy:
      fail-fast: false
      matrix:
        node: [22.x, 24.x]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: ${{ matrix.node }}
          cache: npm
      - run: npm ci
      - run: npm run test:run
      - run: npm run build
```

- [ ] **Step 2: Validate workflow structure locally**

Run:

```sh
node --input-type=module -e 'import { readFileSync } from "node:fs"; import { parse } from "yaml"; parse(readFileSync(".github/workflows/ci.yml", "utf8"));'
```

Expected: exit code 0, proving the workflow is syntactically valid YAML. Review the file to confirm it contains no `publish`, `npm-token`, `secrets`, or write permissions.

- [ ] **Step 3: Commit the CI task**

```bash
git add .github/workflows/ci.yml
git commit -m "ci: verify tests and build"
```

### Task 4: Verify the release-ready repository

**Files:**
- Verify: `package.json`, `LICENSE`, `README.md`, `.github/workflows/ci.yml`, `test/release-readiness.test.ts`

**Interfaces:**
- Consumes: all release-readiness artifacts from Tasks 1–3.
- Produces: local evidence that the package compiles, tests, and has the intended dry-run npm tarball.

- [ ] **Step 1: Run the complete test suite**

Run: `npm run test:run`

Expected: PASS, including `test/release-readiness.test.ts`.

- [ ] **Step 2: Run the TypeScript build**

Run: `npm run build`

Expected: PASS and emits the exported JavaScript and declaration files to `dist/`.

- [ ] **Step 3: Recheck the npm tarball manifest**

Run: `npm pack --dry-run`

Expected: no `src/`, `test/`, workflow, or design-plan files appear; the listed package files are the configured distribution output and standard documentation.

- [ ] **Step 4: Review the final diff and status**

Run: `git diff HEAD~3..HEAD` and `git status --short`

Expected: three focused commits after the design commit and a clean worktree. Do not publish or tag.
