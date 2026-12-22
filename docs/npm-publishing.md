# npm publishing — runbook

Canvas Toolchain publishes 12 packages to npm on every `vX.Y.Z` tag: the unscoped
[`canvas-toolchain`](https://www.npmjs.com/package/canvas-toolchain) entrypoint plus the
`@canvas-toolchain/*` workspace packages that are not channel-only. Channel-distributed
modules (e.g. `@canvas-toolchain/module-announcements`, marked `"private": true`) version
independently via `module-catalog.json` and are excluded from npm publish and the
tag version-lockstep guard. The workflow is `.github/workflows/release-npm.yml`; it runs
alongside the installer release on the same tag.

## How publishing authenticates

npm **Trusted Publishing (OIDC)**. There is no `NPM_TOKEN` and nothing to rotate. Each
published package has a Trusted Publisher on npmjs.com pointing at this repository and
`release-npm.yml`. A new package needs that entry before its first tagged publish. See
[`2026-08-22-npm-oidc-decision.md`](2026-08-22-npm-oidc-decision.md).

## Every release

Nothing manual: pushing the `vX.Y.Z` tag publishes. Versions are locked. CI fails the
publish unless every **non-private** workspace `package.json` version **and** every
intra-workspace dependency pin (`@canvas-toolchain/*` or `canvas-toolchain`) equals the tag
version exactly (no `*`, no ranges). Workspaces with `"private": true` are skipped.

**Before you tag:** put the release's plain-English notes at the top of
`.github/RELEASE_TEMPLATE/installer-release.md` as `## What's new in vX.Y.Z`. The
installer workflow publishes that file as the GitHub Release body. CI runs
`node scripts/check-release-notes.mjs`, which fails when the top section does not name
the version in the root `package.json`, so the notes have to land in the same PR as
the version bump.

## Post-publish smoke (run once after each release)

```bash
cd "$(mktemp -d)"
npx canvas-toolchain@latest &   # should start silently (MCP server on stdio)
```

Or wire `npx canvas-toolchain` into an MCP client and confirm the tool list loads.

The workflow skips versions already on the registry, so if some packages fail, fix the
Trusted Publisher entry and **re-run** the workflow on the same tag. Do **not** publish from
a laptop (it occupies the version and loses provenance) and do **not** retag.
