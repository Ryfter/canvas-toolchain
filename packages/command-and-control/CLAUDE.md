# Command & Control MCP — Claude Instructions

Read this before changing the coordinator or asking Claude to continue the cross-app workflow.

## What This Project Does

Command & Control is the single professor-facing MCP entrypoint for the Canvas course refresh toolchain.

```text
Canvas Backup archive
  -> Curriculum Intelligence analysis and planning
  -> Canvas Design Studio course folder
  -> Canvas-safe HTML
  -> optional Canvas publishing
```

The coordinator is not meant to replace the domain tools. Each app stays independently usable:

- `Canvas-Download` / `canvas-backup` owns downloading Canvas data and creating the local archive.
- `Curriculum-Intelligence` / `@canvas-toolchain/curriculum-intelligence` owns analysis, semester comparison, topic currency, and next-semester planning.
- `canvas-design-studio` / `@canvas-toolchain/canvas-design-studio` owns Canvas-safe HTML generation, design review, and optional page publishing.
- `@canvas-toolchain/command-and-control` owns the one-entrypoint workflow, status reporting, and model-routing layer.

## Current Integration State

Implemented:

- Curriculum Intelligence is a real local npm dependency: `@canvas-toolchain/curriculum-intelligence`.
- Canvas Design Studio is a real local npm dependency: `@canvas-toolchain/canvas-design-studio`.
- `import_course` and `generate_course` call real Design Studio functions.
- `download_canvas_archive` calls the Python Canvas Backup CLI through a bridge instead of pretending a downloader npm package exists.
- `npm run smoke:integration` verifies the cross-app contract with fixtures: archive analysis, Design Studio import, and HTML generation.
- Local registry foundation for installable templates, themes, prompts, and adapter configs lives in `src/registry/local_registry.ts`.
- `install_resource` installs registry resources from `file://`, `github://`, or `ryfter://` URLs through `src/registry/install_resource.ts`.
- `list_installed_resources` and `uninstall_resource` operate on the local registry index and support bundle cascade metadata.
- `search_registry` searches free GitHub `index.json` registries or the configured premium registry.
- `install_resources_from_lockfile` installs plain-text or JSON URL lockfiles with per-resource status reporting.
- Template resource validation lives in `src/resources/template.ts` with local runtime slot validation in `src/resources/slots.ts`.
- Theme resource validation lives in `src/resources/theme.ts` and enforces prompt-first image metadata.
- Prompt-set validation lives in `src/resources/prompt_set.ts` and enforces slot keys, prompt strings, placeholders, and output schemas.
- Bundle installation support is implemented in `src/registry/install_resource.ts` and records bundle includes for cascade uninstall.
- Brand adapter foundation lives in `src/brand/brand_adapter.ts`; `ManualAdapter` fills and validates professor-provided kits.
- `PomelliAdapter` is a no-API stub that logs the limitation and delegates to `ManualAdapter` by default.
- Layout adapter foundation lives in `src/layout/layout_adapter.ts`; `PasteAdapter` points direct calls to the `paste_layout` MCP workflow.
- `StitchAdapter` is a no-API stub that logs the limitation and delegates to `PasteAdapter`.
- `updateCourseMaterials()` now returns the shared comprehensive report shape from `@canvas-toolchain/shared-types`.
- `setup_ollama` MCP tool — atomic 0o600 write to `~/.command-and-control/ollama-config.json`. Discovery mode (no `model`) returns the recommended-models markdown; commit mode validates the model is pulled and writes the config.
- `set_active_llm_provider` MCP tool — atomic 0o600 write to `~/.command-and-control/llm-provider.json`. Switches generation between Anthropic and Ollama; refuses to set a provider whose config is absent.
- `@canvas-toolchain/shared-llm` gains `OllamaLlmClient`, `resolveLlmClient`, `LlmProviderError`, and `fetchRecommendedModels`. All three generation call sites (brainstorm, rubric, answers) route through the C&C `resolveActiveLlmClient` shim.
- `show_canvas_capabilities` MCP tool — returns the canvas-capabilities.yaml catalog as readable markdown, grouped into ✅ Currently Supported and 🛠 Aspirational sections. Optional `category` and `supportStatus` filters.
- `preview_canvas_pattern` MCP tool — renders a specific pattern to a standalone HTML preview at `~/.command-and-control/showcase-previews/<patternId>.html`. Returns an `openInstruction` like `Open file://… in your browser`.
- `set_course_aias_default` MCP tool — sets `defaultAiasLevel` (+ optional `defaultAiasNote`) in a CDS course's `course-config.md`. Per-page overrides via page front matter. CDS's `generate_page` renders an inline callout on assignment + rubric pages when an effective level resolves. AIAS framework: Leon Furze, CC BY-NC-SA 4.0.
- `set_courses_root` MCP tool — sets `coursesRoot` in `~/.command-and-control/config.json`. Validates path exists + is a directory before writing.
- `open_dashboard` MCP tool — starts a local `node:http` server on `127.0.0.1:<auto-port>`, returns the URL. Server renders a single read-only "course health" page from any folders under `coursesRoot` containing `course-config.md`. CLI equivalent: `canvas-toolchain-dashboard`.
- `set_module_enabled` MCP tool — atomic 0o600 write to `~/.command-and-control/modules.json`. Enables/disables a plug-in module post-install — the in-product path that #78's config-time installer checkbox lacked. Always-on (never module-gated) so a disabled module can be re-enabled. Validates the id against the known-module registry; merges the one entry, preserving siblings. Takes effect on the next MCP client reconnect/restart (modules load at startup; no hot-reload).
- `list_modules` MCP tool — read-only; reports each known module's `id`/`name`/`enabled`/`activeProvider`/`handles[]`, loading each fail-soft (a broken module is listed with `loadError`, never throws). Pairs with `set_module_enabled` and feeds #76 discovery.
- `discover_tools` MCP tool — read-only post-install tool discovery (#76). Best-effort Canvas scan cascade (account → per-course → self-report), matched against the `data/known-tools.yaml` catalog and module `handles[]`. Returns detected tools, module-enable suggestions, unmatched (free-form #77 signal), and a catalog pick-list. Pairs with `set_module_enabled` to enable suggested modules.
- `save_institution_profile` MCP tool — writes/merges the master institution profile (`~/.command-and-control/institution-profile.md`) accretively (new tools added, existing preserved) and writes per-class `tools:` deltas into each course's `course-config.md`. Structured markdown (identifiers + fenced YAML `tools` block); identifiers + tool inventory only, never tokens/student data. The profile is the payload for usage feedback (#77).
- `submit_usage_feedback` MCP tool — opt-in (#77). Turns the master institution profile into an **anonymized** GitHub issue (`usage-feedback` label on `Ryfter/canvas-toolchain`) so the author can see which tools professors use and prioritize integrations. Default-deny anonymization: only coarse `SAFE_IDENTIFIER_KEYS` (`lms`, `institutionType`, `sizeBucket`, `region`) survive; `named:true` opts into full identifiers. Stateless two-call confirm gate — call once to review the exact payload, call again with `confirm:true` to submit via `gh issue create`. No browser fallback: missing/unauthed `gh` → `GH_UNAVAILABLE`. Never transmits tokens or student data; tools are field-guarded to `SAFE_TOOL_KEYS`.
- `accessibility_review_queue` MCP tool — the per-course "near the edge" a11y worklist (`<courseDir>/.a11y/review-queue.json`, store owned by CDS `tools/a11y/records.ts`). `action:"list"` (default) prints open entries worst-margin first with Canvas URLs; `action:"resolve"` marks a page reviewed-by-human with an optional note. The professor is the final arbiter.
- `audit_course_accessibility` MCP tool — full WCAG 2.2 engine stack over every generated page under `<courseDir>/output`, per-page verdicts vs the required level (default WCAG 2.1 AA), refreshes the review queue. `publish_course` gates per file on a11y warnings: clear failures need `a11yAcknowledgments: { "<file>": ["<sc>", …] }`, borderline needs `{ "<file>": true }`; FERPA/validation blocks stay absolute.
- `browse_module_catalog` MCP tool — read-only. Fetches `module-catalog.json` (5s timeout, 24h cache) and merges it with local state, reporting each catalog module as bundled / not installed / installed (enabled or disabled) / update available, plus any pending installer-GUI requests (`clearPending: true` discards stale ones). Feeds `discover_tools`' catalog-suggestion matching via `matchCatalogSuggestions`.
- `install_module` MCP tool — two-call confirm gate (same idiom as `wave_deep_check`): call 1 previews name/version/description/size/source/sha256/handles with no side effects (too-old host → `HOST_TOO_OLD` refusal instead of a preview); call 2 (`confirm: true`) downloads to a temp file, verifies its sha256 against the catalog entry (refusing on any mismatch — the single fail-closed choke point in `src/channel/install.ts`), places it atomically, records it in `installed-modules.json`, enables it, and clears any matching pending request. Upgrades retain the previous version's artifact + hash until the new version loads successfully once.
- `uninstall_module` MCP tool — removes a channel-installed artifact + its `installed-modules.json` record and disables it in `modules.json`. Bundled modules (present in `KNOWN_MODULES`) refuse uninstall — `set_module_enabled` is the only lever for those.
- Loader phase 2 (`src/modules/registry.ts` `loadInstalledArtifacts()`/`loadModules()`): after the static `KNOWN_MODULES` pass, reads `installed-modules.json` and, for each enabled entry, **re-hashes the artifact file against its recorded sha256 immediately before every dynamic import** — mismatch, missing file, contract violation, or a throwing import are all skipped with a logged warning, never loaded (fail-closed), and never crash the host (fail-soft; the server always starts). On an id collision between bundled and installed, the **semver-newer version wins** (equal versions keep bundled — no download needed); a successful load prunes any retained previous version. See `docs/module-channel.md` for the publish/install runbook and `docs/superpowers/specs/2026-07-11-plugin-module-channel-design.md` for the full design.

Both formerly-pending items have since shipped:

- **Course-wide publish as one reviewed transaction (#64)** — shipped as the Versioning & Rollback (V&R) system: `preview_course_publish` + `publish_course` with per-snapshot store, rollback, widget publishing, Canvas breadcrumbs, per-page approvals, and snapshot retention/auto-pruning. No longer a placeholder.
- **A single native installer (#63)** — shipped in v1.0 (Go + Fyne; see Native Installer Design below).

Shipped in v0.9.1 (Plan 1 — `installer/docs/plans/2026-05-26-cc-credential-tools-and-update-nudge.md`):

- `setup_anthropic` MCP tool — atomic 0o600 write to `~/.command-and-control/anthropic-config.json`, validates against `api.anthropic.com/v1/messages`.
- `setup_canvas` MCP tool — same pattern, validates against `/api/v1/users/self`.
- Update-availability nudge — server checks GitHub Releases on startup (24h cache, 5s timeout) and appends a one-line "Update available" notice to every successful tool response when the bundled version is older than the latest release.

## Provider Switching Workflow

Generation-time LLM provider (brainstorm, rubric, answers bot) is selectable. Two providers supported in v1: Anthropic (cloud) and Ollama (local).

```text
Anthropic-only setup:
  setup_anthropic → set_active_llm_provider({ provider: 'anthropic' })

Ollama-only setup:
  setup_ollama (no model) → returns recommended-models.md verbatim
  setup_ollama({ model: '<chosen>' })  → validates + writes ollama-config.json
  set_active_llm_provider({ provider: 'ollama' })

Switching later (both configs present):
  set_active_llm_provider({ provider: 'anthropic' | 'ollama' })
```

Provider failures (Ollama down, Anthropic key revoked, etc.) surface as structured `{ error, message, fix }` results — no silent cross-provider fallback. See `packages/command-and-control/docs/superpowers/specs/2026-06-05-ollama-generation-fallback-design.md` for the full error code catalog.

## Canvas Capability Showcase

Two MCP tools surface the Canvas-safe design pattern catalog so professors can discover what's possible without reading the KB:

```text
Browse:  show_canvas_capabilities
Filter:  show_canvas_capabilities({ category: 'information' })
         show_canvas_capabilities({ supportStatus: 'aspirational' })
Render:  preview_canvas_pattern({ patternId: 'comparison-card' })
          → writes ~/.command-and-control/showcase-previews/<id>.html
          → return value includes an "Open file://…" instruction
```

The catalog lives at `packages/canvas-design-studio/data/canvas-capabilities.yaml`. Adding a new pattern is a content PR — no TypeScript change. Each pattern has a `supportStatus` of `supported`, `partial`, or `aspirational`; aspirational entries represent Canvas-safe possibilities CDS does not yet generate, and serve as a roadmap signal for future work.

See `packages/command-and-control/docs/superpowers/specs/2026-06-05-canvas-capability-showcase-design.md` for the full data model and tool contracts.

## Local Dashboard (#68)

A localhost-only HTTP server that surfaces read-only course health metrics.

```text
Setup:        set_courses_root({ coursesRoot: '<absolute path to your courses folder>' })
Launch (MCP): open_dashboard({}) → returns http://127.0.0.1:<port>/
Launch (CLI): canvas-toolchain-dashboard
```

The dashboard discovers courses by walking `coursesRoot` for folders containing `course-config.md`. For each, it shows: course name, semester, page count, last-publish timestamp, transcript coverage (week folders with `.enriched.md` / total week folders), and a green/yellow/red health indicator.

Plain `node:http` + server-rendered HTML; no client JS, no external assets. Binds to `127.0.0.1` only — no auth (relies on the localhost trust boundary). Write actions, run history, semester stats, and vocab/config edit forms are deferred to v2 follow-ups.

## Native Installer Design (spec written, plans drafted)

**Spec:** [`installer/docs/specs/2026-05-26-installer-design.md`](../../installer/docs/specs/2026-05-26-installer-design.md).
**Plans:** Plan 1 (C&C features above), Plan 2 (Go installer), Plan 3 (CI release workflow) — all under `installer/docs/plans/`.
**Implementation:** Hand Plan 2 + Plan 3 to Codex via `codex:codex-rescue` once Plan 1 is merged.

**TL;DR** — Go + Fyne native binary (.exe / .pkg). Self-contained: bundles canvas-toolchain source + Node 24 runtime. 5-screen wizard. Wires Claude Desktop + Claude Code. Auto-updater shortcut. All APIs optional with `setup_*` backfill. No code signing — release notes document the one-time SmartScreen/Gatekeeper bypass.

The spec at `installer/docs/specs/2026-05-26-installer-design.md` is the canonical reference for every detail (screens, paths, error handling, update flow, CI). Don't duplicate it here.

**the professor's hard constraint that drove all of this:** "rational, intelligent people see (or hear) command line and just shut their brains down. It's easier to have a gui walkthrough for most people."

## Future Ideas (not yet specced)

### Canvas Capability Showcase + Template Creator

**Reasoning:** "I don't know what all is possible within the capacity of what Canvas gives us. So I need a way to show off features and capabilities and maybe even a way to help create pages."

Canvas's constraints (no JS, no `<style>`, inline CSS only) make "interactive" genuinely tricky — professors don't know what to ask for because they've never seen what's achievable. Two goals: (1) demonstrate the full design surface so professors know the option space, and (2) provide an assisted creation flow that generates valid Canvas HTML from structured choices.

### Information Hierarchy / Content Priority System

**Reasoning:** "Maybe create a ranking of sorts that helps identify what information on a page needs to be really easy to find — just a glance / get the gist — vs what is needed for a deeper look, all the deeper supporting docs."

A "ranking" layer for Canvas page content that classifies each element by how urgently a student needs it:
- **Tier 1 — At a glance:** The gist in 5 seconds (due date, deliverable, one-sentence context)
- **Tier 2 — Working detail:** What a student needs to actually complete the assignment
- **Tier 3 — Deep support:** Rubric breakdowns, examples, reference docs

This could drive visual design decisions (prominence, placement, callout styles) and feed into the template creator.

### AI-Friendly Rubric System — SHIPPED

**Status (2026-06-15): shipped.** The student-facing rewrite + per-criterion worked examples + LLM-paste `.md` shipped 2026-06-01 as `draft_student_rubric` (#67). The Canvas-sync gap shipped 2026-06-15 as **`review_canvas_rubric`** (Phase 1): pulls the rubric from Canvas (assignment-first → course-list fallback), detects changes vs the last rewrite, and runs a smart triage (acceptable / needs-update / needs-review) that proposes a revised faculty rubric before feeding the unchanged `draft_student_rubric`. Code under `src/tools/rubric/` + `src/tools/workflows/review_canvas_rubric.ts`. See decision `d004`. **Still open (not built):** per-persona criterion explanations, and Phase 2 auto-mining of prior-semester student questions (deferred behind a data spike). Original reasoning kept below for context.

**Reasoning:** "I have a rubric from this past semester. In reading it, I knew what it meant, but in reading it and trying to explain it to a student, I realized it sucked. Like it was HORRIBLE. Right now it is not simple to get the rubric."

The core pain: The professor could interpret the rubric as faculty but couldn't explain it to a student because the language wasn't written for students. Official Canvas rubrics are faculty-facing — dense, criterion-heavy, written to justify grades rather than guide work.

Ideas:
- Rewrite rubric criteria in student-facing language with per-criterion plain-English explainers
- "Rubric Help" component: a companion page or expandable section with worked examples per criterion
- Optional tie-in to course personas (explain the same criterion differently for different learning styles)
- **Markdown export** so students can paste the rubric directly into an LLM for help — "the ability to just download a markdown file for students to add to an LLM would be incredibly helpful"
- Sync mechanism with the official Canvas rubric so rewrites stay current when the professor edits it
- May be worthwhile as a standalone "Rubric Help" item separate from the assignment page

These three ideas are related — the rubric system could use the hierarchy framework, and both could appear in the showcase.

### Local C&C Dashboard

The read-only course-health page shipped as #68 (`open_dashboard`; see Local Dashboard above). A management UI for pipeline history and vocab editing was not built. The note below is the original priority call, not a description of the current tool.

**Reasoning:** "I want it to function first, and be awesome, then we can move to something more."

A local web dashboard for managing the toolchain: semester stats, course health at a glance, pipeline run history, vocab/config management UI. Stats pulled from previous semesters.

## Reasoning Behind the Current Shape

Do not port the whole toolchain to Go yet. Go may be useful later for a single installer or for a future Canvas Backup rewrite, but the working product logic is already tested in TypeScript and Python. The lowest-risk path is to harden the TypeScript coordinator and reach Python through a small, explicit CLI bridge.

Do not make Canvas API publishing required. The no-token/manual HTML paste path remains a first-class professor workflow. Direct Canvas publishing is optional convenience.

Keep the local archive as the source of truth. Google Drive is only a mirror.

## Files to Read First

| Need | File |
| --- | --- |
| Cross-app contracts and verification | `docs/integration-contracts.md` |
| Accepted architecture review backlog | `docs/architecture-review-followups.md` |
| Agent handoff and repo layout | `AGENTS.md` |
| Tool registrations | `src/index.ts` |
| Design Studio bridge | `src/passthrough/design_tools.ts` |
| Canvas Backup bridge | `src/passthrough/downloader_tools.ts` |
| Workflow tools | `src/tools/workflows/` |
| Local registry foundation | `src/registry/local_registry.ts` |
| Registry implementation plan | `docs/superpowers/plans/2026-05-21-local-registry.md` |
| Install resource resolver/tool | `src/registry/install_resource.ts`, `docs/superpowers/plans/2026-05-21-install-resource.md` |
| List/uninstall registry tools | `src/registry/local_registry.ts`, `docs/superpowers/plans/2026-05-21-list-uninstall-resources.md` |
| Search registry tool | `src/registry/search_registry.ts`, `docs/superpowers/plans/2026-05-21-search-registry.md` |
| Lockfile install tool | `src/registry/lockfile_install.ts`, `docs/superpowers/plans/2026-05-21-lockfile-install.md` |
| Template validator | `src/resources/template.ts`, `docs/superpowers/plans/2026-05-21-template-validator.md` |
| Theme validator | `src/resources/theme.ts`, `docs/superpowers/plans/2026-05-21-theme-validator.md` |
| Prompt-set validator | `src/resources/prompt_set.ts`, `docs/superpowers/plans/2026-05-21-prompt-set-validator.md` |
| Bundle install | `src/registry/install_resource.ts`, `docs/superpowers/plans/2026-05-21-bundle-install.md` |
| Brand adapters | `src/brand/`, `docs/superpowers/plans/2026-05-21-brand-adapter.md` |
| Pomelli stub | `src/brand/pomelli_adapter.ts`, `docs/superpowers/plans/2026-05-21-pomelli-adapter-stub.md` |
| Layout adapters | `src/layout/`, `docs/superpowers/plans/2026-05-21-layout-adapter.md` |
| Stitch stub | `src/layout/stitch_adapter.ts`, `docs/superpowers/plans/2026-05-21-stitch-adapter-stub.md` |
| Update course materials report | `packages/shared-types/src/index.ts`, `docs/superpowers/plans/2026-05-21-update-course-materials-result.md` |

## Verification

Run these before claiming the coordinator is healthy:

```powershell
npm test
npm run build
npm run smoke:integration
```

When changing file contracts between apps, also run:

```bash
cd ../Curriculum-Intelligence && npm test && npm run build
cd ../canvas-design-studio && npm test && npm run build
cd ../Canvas-Download && python -m pytest
```

## Downloader Bridge

`download_canvas_archive` discovers Canvas Backup in this order:

1. `CANVAS_BACKUP_COMMAND`
2. `CANVAS_BACKUP_REPO` plus its `.venv`
3. sibling checkout `../Canvas-Download` plus its `.venv`
4. `canvas-backup` on `PATH`

The bridge returns stdout/stderr plus the parsed archive path when Canvas Backup prints it.

Architecture review follow-ups for this bridge are tracked in `docs/architecture-review-followups.md`. The highest-priority items are a self-contained `canvas-backup.exe`, a persisted downloader executable path in `setup_cc`, and JSON-lines progress forwarded through MCP progress notifications.

## Design Studio Bridge

Use these C&C pass-throughs for the current integrated workflow:

- `import_course`: Canvas Backup archive -> Canvas Design Studio `course/` folder
- `generate_course`: Canvas Design Studio `course/` folder -> Canvas-safe HTML output

`publish_course` is shipped as a reviewed transaction (the V&R system): preview → per-page approvals → `publish_course`, with snapshots, rollback, widget publishing, Canvas breadcrumbs, and snapshot retention/auto-pruning. It deliberately keeps the manual generate-and-paste workflow first-class — Canvas API publishing is optional convenience. Pair it with `preview_course_publish` to review changes before anything touches live student-facing content.
