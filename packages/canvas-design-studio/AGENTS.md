# Canvas Design Studio — Agent Handoff Guide

Read this before touching anything in this package. It covers architecture and the Panopto enrichment module first, then the design-system and Canvas-HTML rules. **Read [Hard Rules for Canvas HTML Generation](#hard-rules-for-canvas-html-generation) before generating any HTML.**

---

## What this project is

**Canvas Design Studio** (`@canvas-toolchain/canvas-design-studio`) is an MCP server that generates, previews, and manages Canvas LMS HTML pages. It is imported as a local npm dependency by Command & Control; it is also usable standalone.

**Stack:** Node.js 22.12+, TypeScript ESM, `@modelcontextprotocol/sdk`, `@canvas-toolchain/curriculum-intelligence` (local file dep for VTT parsing).

**Run tests:** `npm test`
**Build:** `npm run build`

---

## Repository layout

```
src/
  index.ts                  ← MCP server entry; all tool registrations
  tools/
    panopto.ts              ← Panopto session listing + bulk VTT download + _sessions.json manifest
    panopto-enrich.ts       ← VTT enrichment algorithm (filler removal, corrections, deep links)
    setup-course.ts         ← course folder scaffolding
    generate-course.ts      ← course folder → Canvas-safe HTML
    import-course.ts        ← Canvas Backup archive → course folder
    ...
tests/
  panopto-bulk.test.ts      ← bulk download + manifest tests
  panopto-enrich.test.ts    ← enrichment algorithm unit tests
  ...
```

---

## Panopto enrichment module (`src/tools/panopto-enrich.ts`)

This module is the enrichment engine for the Panopto transcript pipeline. It lives in CDS (not C&C) because it depends on `@canvas-toolchain/curriculum-intelligence`'s VTT parser and produces markdown content — both are design/content concerns, not workflow concerns.

### Exports

| Export | Purpose |
|--------|---------|
| `BUILTIN_FILLER_WORDS` | Default filler list; exported so callers can spread it with professor additions without mutating the constant |
| `enrichVtt(vttContent, session, options)` | Core algorithm; takes raw VTT string, returns enriched markdown string |
| `enrichVttFile(vttPath, session, options)` | Thin wrapper: `readFileSync` + `enrichVtt` |
| `EnrichVttOptions` | `{ fillerWords, corrections, domain }` |
| `SessionManifestEntry` | Single session shape from `_sessions.json` |
| `SessionsManifest` | Full `_sessions.json` shape (read by C&C's `enrich_panopto_transcripts`) |

`KEY_STATEMENT_TRIGGERS` is intentionally **not exported**. Professors customize output via `setup_panopto_vocab` corrections; trigger-list extension is future scope.

### `enrichVtt` algorithm

```
1. parseVtt(vttContent)             → TranscriptCue[] { startSec, endSec, text }
2. Strip filler words               → regex \b(word|...)\b[,]? (gi)
3. Apply corrections                → text.replaceAll(from, to) for each correction
4. Collapse multiple spaces         → text.replace(/  +/g, ' ').trim()
5. Classify key statements          → KEY_STATEMENT_TRIGGERS.some(t => lower.includes(t))
6. Bucket by Math.floor(startSec / 300)  → 5-minute windows
7. Render header                    → # Title + Date (Intl UTC) + Duration
8. Render each bucket               → prose flush before blockquotes; blockquotes for key statements
9. Deep link after each non-last bucket → [→ MM:SS](https://{domain}/Panopto/...?id=...&start=N)
```

### Design decisions with reasoning

**Filler regex uses `\b` word boundaries + `[,]?`**
Word boundaries correctly match multi-word fillers like "you know" without eating adjacent words. The `[,]?` suffix eats any trailing comma that would otherwise be stranded as leading punctuation after the filler is removed — e.g. `"So, the point is"` → `"the point is"` instead of `", the point is"`.

**Empty-list guard before regex compile**
`options.fillerWords.length > 0` check before building the regex prevents compiling `\b()\b` when the list is empty, which would throw a runtime error.

**Corrections use `replaceAll`, not regex**
Corrections are literal acronym/name fixes (e.g. KOBE→COBE). Using `replaceAll` avoids requiring callers to escape regex metacharacters in their correction strings.

**5-minute bucket granularity**
Panopto's viewer URL accepts `&start=<seconds>`. Five minutes is the coarsest useful granularity for lecture navigation — fine enough to jump into a topic, coarse enough that the link count doesn't overwhelm the document.

**Deep link points to the start of the *next* bucket, not the current one**
The link at the bottom of a bucket lets readers jump to where the *next* section starts — a forward-navigation aid rather than a back-reference to the section they're already reading.

**UTC timezone in `Intl.DateTimeFormat`**
`session.startTime` is an ISO UTC string from the Panopto API. Rendering it in local timezone would shift the displayed date for professors in non-UTC zones (e.g. MDT is UTC-6, so a 1:00 AM UTC recording would show the previous date locally).

**`Math.floor(seconds)` in `formatDuration`**
The Panopto API returns `duration` as a float (e.g. `3600.47`). `Math.floor` prevents `"1:00:00.47"` in the rendered header.

---

## Test isolation pattern

```typescript
beforeEach(() => {
  vi.mock('@canvas-toolchain/curriculum-intelligence/dist/parsers/transcript_vtt.js', () => ({
    parseVtt: vi.fn(),
  }));
});
```

`panopto-enrich.test.ts` mocks `parseVtt` so tests control cue input directly. `panopto-bulk.test.ts` mocks `node:fs` to avoid real disk I/O.

---

## Adding a new enrichment feature

1. Add the logic to `enrichVtt` in `src/tools/panopto-enrich.ts`.
2. Add corresponding options to `EnrichVttOptions` if it needs professor configuration.
3. If professor-configurable, add the backing field to `PanoptoVocab` in C&C's `setup_panopto_vocab.ts` and merge it in `enrich_panopto_transcripts.ts`.
4. Write tests in `tests/panopto-enrich.test.ts` before implementation (TDD).
5. Run `npm run build` after changes — C&C imports from `dist/`, not `src/`.

---

## Project Purpose

This project is a **Canvas LMS HTML Design Studio** — a tool for generating, previewing, and managing rich HTML page templates for Canvas LMS courses.

The reference knowledge base in `docs/canvas-design-kb/` contains everything needed to generate valid, well-designed Canvas HTML. **Always consult it before generating any Canvas HTML.**

---

## Role in the Four-Project Workflow

Canvas Design Studio is the presentation and Canvas-safe HTML layer in the larger course refresh workflow:

```text
Canvas Backup archive
  -> Curriculum Intelligence analysis and next-plan
  -> Canvas Design Studio course folder
  -> Canvas-safe HTML
  -> optional Canvas publishing
```

`packages/command-and-control` now imports this project as the real local npm package `@canvas-toolchain/canvas-design-studio`. Do not use or document the stale package name `canvas-design-studio-mcp`.

Command & Control currently calls these Design Studio functions directly:

- `import_course`: Canvas Backup archive -> Design Studio `course/` folder
- `generate_course`: Design Studio `course/` folder -> Canvas-safe HTML

`publish_course` is shipped in Command & Control as a reviewed page-by-page transaction (the V&R system: preview → per-page approvals → publish, with snapshots/rollback). Keep the manual generate-and-paste workflow first-class; Canvas API publishing is optional convenience, not a requirement.

Reasoning:

- This project already has tested TypeScript MCP tooling and should not be rewritten just to fit the coordinator.
- Canvas Backup remains Python for now and is reached through C&C's CLI bridge.
- Go is only a future candidate for a single installer/launcher or downloader rewrite if setup friction becomes the blocker.

Architecture review follow-up:

- Preserve the ignore-unknown-front-matter behavior. Curriculum Intelligence may later export namespaced planning metadata such as `ci:` or a sidecar `planning-manifest.json`; Design Studio should not fail on non-design keys.
- Do not silently discard planning metadata if Design Studio later adds a roundtrip/export path. Keep design concerns and CI planning concerns separated.

---

## How to Use the Knowledge Base

The KB is in `docs/canvas-design-kb/`. Key files to read before doing Canvas-related work:

| Need | File to read |
|---|---|
| What CSS is allowed | `docs/canvas-design-kb/01-canvas-rce/HTML-Allowlist.md` |
| Canvas's built-in classes (grid, borders) | `docs/canvas-design-kb/01-canvas-rce/Canvas-Built-In-CSS-Classes.md` |
| What gets stripped by Canvas | `docs/canvas-design-kb/01-canvas-rce/RCE-Limitations-and-Workarounds.md` |
| Design tokens (colors, type, spacing) | `docs/canvas-design-kb/02-design-md/DESIGN-MD-Canvas-Template.md` |
| Ready-to-use HTML components | `docs/canvas-design-kb/03-design-systems/Component-Library.md` |
| Full home page template | `docs/canvas-design-kb/05-patterns/Course-Home-Page.md` |
| Accessibility rules | `docs/canvas-design-kb/06-accessibility/Accessibility-Overview.md` |

---

## Hard Rules for Canvas HTML Generation

These are non-negotiable constraints sourced from the Canvas RCE sanitizer and Instructure's allowlist. Violating them produces broken output.

1. **No `<style>` blocks** — all CSS must be inline `style=""` attributes
2. **No `<script>` tags** — no JavaScript
3. **No `filter`** — not on Instructure's allowlist, stripped by Canvas; also **no `position: fixed` or `position: sticky`** (removed for security; `static`, `relative`, `absolute` are fine)
4. **Avoid `box-shadow`, `transform`, `transition`, `animation`, `opacity`** — Instructure's published allowlist (checked 2026-12-10) now permits them, and `canvasSafeTransform` keeps them in content it processes, but they are not yet verified on a live course, so generated output must not add them (use borders and `rgba()` colors)
5. **Avoid `gap`** in flex/grid (allowed per Instructure, same caveat) — use `margin` on children OR use Canvas's built-in grid classes
6. **No `<h1>`** in body HTML — Canvas uses H1 for the page title; start at H2
7. **No `@font-face` or `@import`** — use `Lato, sans-serif`
8. **No event attributes** (`onclick`, `onload`, etc.)
9. `border-radius` **IS** allowed — use freely
10. `display: flex` and `display: grid` **ARE** allowed as shorthand

---

## Accessibility checking

Use `runConformanceCheck` (`src/tools/a11y/conformance.ts`) for all new
accessibility checking — it runs the in-house + axe-core engines and returns a
canonical WCAG 2.2 `ConformanceReport`. `auditAccessibility` is only the in-house
engine primitive behind it and is not exported from the package. Full reference: `docs/accessibility.md`.

Publishing gates on the conformance verdict (Phase 2): `publish_to_canvas` blocks with
`ACCESSIBILITY_ACK_REQUIRED` until the professor acknowledges — `acknowledgeAccessibility: true`
for borderline, a named-SC array for clear failures. Acknowledgments append to
`<courseDir>/.a11y/acknowledgments.json` (see `src/tools/a11y/records.ts`, which also owns the
borderline review queue store). FERPA and RCE validation gates are unchanged and run first.

**Phase 3 (institution policy + WCAG 3 advisories + WAVE deep check):** new code should call
`runPolicyConformanceCheck` (`src/tools/a11y/policy.ts`) instead of bare `runConformanceCheck`
— it resolves the required conformance level from the stored `accessibilityPolicy`, decorates
the report with the cadence nudge and the WCAG 3 draft advisory section, and is byte-identical
to the bare check when no policy is configured. The same file owns `loadAccessibilityPolicy` /
`saveAccessibilityPolicy` and `loadWaveApiKey` / `saveWaveApiKey`; both the policy block and the
WAVE API key live in the institution config, never in this repo. The WAVE deep-check adapter
(paid API, publicly-reachable pages only, with a pre-flight auth-gate refusal) lives in
`src/tools/a11y/wave.ts` (`waveDeepCheck`). All seven conformance call sites (generate/redesign/
publish/render-engine/validate here, plus C&C's `scan_warnings` and `audit_course_accessibility`)
now go through `runPolicyConformanceCheck`.

---

## TL;DR Card (Content Priority Tiers, #66)

`generate_page` checks each input markdown file's front matter for a `tiers:`
block. When present AND it contains tier-1 sections, a "Quick Reference" card
is prepended to the rendered page body. Card uses inline CSS only and the University
primary blue palette.

Pages without a `tiers` block (or with only tier-2/3 entries) render exactly
as before — zero regression risk.

Tier data is populated by CI's `analyze_course` (with `courseDir` supplied) —
see `packages/curriculum-intelligence/AGENTS.md`. Professors can edit any
field of the `tiers:` block manually; set `tiers.locked: true` to keep the
edit from being overwritten on the next analyze run.

---

## AI Assessment Scale (AIAS, #92)

`generate_page` checks each input markdown file for AIAS metadata. When the
page is an assignment or rubric type AND an effective level resolves (page
override > course default), a single inline callout is prepended ABOVE the
TL;DR card.

- **Course default:** `defaultAiasLevel` (+ optional `defaultAiasNote`) in
  `course-config.md` front matter. Set via the `set_course_aias_default` MCP
  tool.
- **Per-page override:** `aiasLevel` (+ optional `aiasNote`) in page front
  matter.
- **Canonical text fallback:** when no `aiasNote` is supplied at either
  layer, the canonical text for the level applies.

**Attribution:** AIAS by Leon Furze (https://aiassessmentscale.com/),
licensed CC BY-NC-SA 4.0. Canonical text is summarized for display; full
framework is at the source.

---

## Course Learning Outcomes (CLOs, #91)

Each course can declare a CLO catalog in `course-config.md` front matter:

```yaml
clos:
  - id: '1'
    name: Analyzing
    statement: Students will be able to analyze business data.
    tag: core             # optional: 'core' | 'supporting'
  - id: '2'
    name: Communicating
    statement: Students will be able to communicate insights.
```

Each assignment or rubric page references catalog IDs via `clos: ['1', '2']` in its own front matter. At render time, `generate_page` joins the IDs against the catalog and surfaces a "Supports CLOs:" line at the bottom of the existing TL;DR card from #66.

CLOs render only on **assignment** and **rubric** page types — not on other page types. Unknown IDs degrade silently (line shows resolved CLOs only; nothing renders if zero resolve).

---

## Canvas Built-In CSS Classes (Use These for Layouts)

These classes come from Canvas's own stylesheet — no admin access needed:

```html
<!-- Responsive 2-column layout (stacks on mobile automatically) -->
<div class="content-box">
  <div class="grid-row">
    <div class="col-xs-12 col-md-6">Left column</div>
    <div class="col-xs-12 col-md-6">Right column</div>
  </div>
</div>

<!-- Bordered rounded box -->
<div class="border border-trbl border-round" style="padding: 16px;">
  Content
</div>

<!-- Professional data table -->
<table class="ic-Table ic-Table--hover-row" style="width: 100%;">...</table>
```

---

## Design Tokens

From `docs/canvas-design-kb/02-design-md/DESIGN-MD-Canvas-Template.md`:

```
Primary:        #0033A0  (University blue — hero banners, active nav, primary buttons)
Primary-dark:   #002277  (footer bars, hover states)
Primary-light:  #E6ECF9  (callout backgrounds, light tints)
Neutral:        #F4F3EF  (page background, nav bar background)
Neutral-dark:   #e0e0d8  (card borders)
Text-primary:   #1A1A1A  (body text)
Text-secondary: #555550  (muted text)
White:          #ffffff  (card backgrounds)

Info:    bg #E6F1FB / text+border #185FA5
Success: bg #EAF3DE / text+border #3B6D11
Warning: bg #FAEEDA / text+border #854F0B
Danger:  bg #FCEBEB / text+border #A32D2D

Border-radius: sm=4px  md=8px  lg=10px  xl=14px  pill=20px
Spacing:       xs=4px  sm=8px  md=16px  lg=24px  xl=48px
Font:          Lato, sans-serif
```

---

## Workflow for Generating Canvas HTML

1. Read the relevant KB file(s) for the page type
2. Apply design tokens from `DESIGN.md` or the KB template
3. Generate HTML using only allowed tags and CSS properties
4. Use `content-box` + `grid-row` + `col-*` classes for multi-column layouts
5. Verify: no `<style>` blocks, no `<script>`, no disallowed CSS properties
6. Check heading hierarchy (H2 → H3 → H4, never H1)
7. Verify every `<img>` has an `alt=""` attribute
8. Save output to `src/templates/` or `output/`

---

## KB Update Policy

When Canvas changes its HTML allowlist:
1. Update the relevant file in `docs/canvas-design-kb/`
2. Add an entry to `docs/canvas-design-kb/00-meta/Changelog.md`
3. If the change affects `AGENTS.md` (e.g., a new allowed/disallowed property), update it here too

---

## Ingest Workflow (Primary Entry Point for Professors)

When a professor wants to generate a Canvas page, they fill in the `ingest/` folder and give you a single prompt. **Always check `ingest/` before starting any page generation.**

### Ingest Folder

```
ingest/
├── course-config.md      ← REQUIRED: course number, name, professor, semester
├── assignment-brief.md   ← REQUIRED: raw assignment instructions (any format)
└── style-notes.md        ← OPTIONAL: layout, tone, hero image, extra sections
```

### How to Process an Ingest Request

When asked to "build a page from ingest/" or similar:

1. Read `ingest/course-config.md` — scan every field for unfilled placeholders (anything in `[brackets]` or left blank after the colon)
   - If any required fields are unfilled (Institution, Professor, Course Number, Course Name, Assignment Number, Semester): ask the professor for all missing values in a single message — do not ask one at a time
   - Once you have the answers, write them into `ingest/course-config.md` before proceeding
   - Optional fields (Page Title, Tone) can remain blank — use project defaults
2. Read `ingest/assignment-brief.md` — this is the raw source content; rewrite it into polished, student-friendly copy
3. Read `ingest/style-notes.md` — apply any layout or tone preferences; use project defaults for anything left blank
4. Read the relevant KB file(s) for the page type
5. Generate the HTML using all Canvas hard rules and design tokens
6. Save to `output/[course-number]-[assignment-number]-page.html`
7. Report: what was built, the output filename, and the hero image prompt if one is needed

### The Prompt Professors Use

> "Read everything in `ingest/`, then generate a Canvas assignment page using the design system in this project. Save it to `output/`."

That's it. Everything else is derived from the ingest files and this file.

### Hero Image

If `style-notes.md` requests a hero image (or if it's blank and the assignment warrants one), generate a ChatGPT image prompt tailored to the assignment topic and tell the professor:
- The prompt to use
- The required size (1200×400px)
- That they replace `HERO_IMAGE_URL` in the output file with the hosted image URL

---

## Common Tasks

**"Build a page from ingest/"** *(most common)*
→ Read all three files in `ingest/`, then follow the Ingest Workflow section above.

**"Generate a course home page"**
→ Read `docs/canvas-design-kb/05-patterns/Course-Home-Page.md`, then generate with actual course content.

**"Add a callout box"**
→ Read `docs/canvas-design-kb/03-design-systems/Component-Library.md` section 3.

**"Make a two-column layout"**
→ Use `content-box` + `grid-row` + `col-xs-12 col-md-6` (Canvas built-in classes, no admin needed).

**"Check if a CSS property is allowed"**
→ Read `docs/canvas-design-kb/01-canvas-rce/HTML-Allowlist.md`.

**"Update the design system colors"**
→ Edit `DESIGN.md` and update the Design Tokens section above in this file.
