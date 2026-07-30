# Release readiness design

## Goal

Prepare `response-goal-engine` for a manual public npm release without
publishing, tagging, or introducing automated release management.

## Package surface

- License the project under MIT.
- Declare the GitHub repository, issue tracker, homepage, keywords, and
  package files in `package.json`.
- Remove `private: true` so an authorized maintainer can publish the package.
- Publish only built artifacts and standard package documentation. The
  TypeScript source and tests remain in the repository but outside the npm
  tarball.
- Add `prepublishOnly` to compile the distribution immediately before npm
  publishing. It does not run `npm publish` itself.

## Continuous integration

Add a GitHub Actions workflow triggered by pushes and pull requests. It will
run `npm ci`, the full test suite, and the TypeScript build on the active LTS
Node versions. The workflow has no credentials and cannot publish releases.

## Validation

Release-readiness tests will inspect package metadata and run `npm pack --dry-run`
to confirm the intended tarball contents. Existing tests and the TypeScript
build remain the functional regression checks.

## Non-goals

- No npm publish, git tag, GitHub release, or credentials changes.
- No release automation, changesets, or semantic-release setup.
- No API or runtime behavior changes.
