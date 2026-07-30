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
