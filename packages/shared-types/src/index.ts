/**
 * Shared types for the Canvas Toolchain monorepo.
 *
 * These types are used across Curriculum Intelligence, Canvas Design Studio,
 * and Command & Control. Add types here when they need to be shared between
 * two or more packages.
 *
 * TODO (issue #2): migrate Verdict, TopicMap, BrandKit, slot vocabulary,
 * TrajectoryEntry and UpdateCourseMaterialsInput here as each is refactored.
 */

// ── Verdict ──────────────────────────────────────────────────────────────────

export type Verdict = 'KEEP' | 'UPDATE' | 'DROP' | 'ADD';

export const VERDICTS: Verdict[] = ['KEEP', 'UPDATE', 'DROP', 'ADD'];

// ── Template slot vocabulary ──────────────────────────────────────────────────

export const CORE_SLOTS = [
  'hero',
  'intro',
  'body',
  'callout',
  'comparison',
  'examples',
  'objectives',
  'resources',
  'footer',
  'panopto',
] as const;

export type CoreSlot = typeof CORE_SLOTS[number];

/** Extension slot name — must start with 'x-' */
export type ExtensionSlot = `x-${string}`;

export type SlotName = CoreSlot | ExtensionSlot;

// ── Placeholders — to be migrated from individual packages ───────────────────
// See GitHub issue #2 for the full list of types to move here.

// ── Brand kits ────────────────────────────────────────────────────────────────

export interface BrandKitInput {
  /** A URL the adapter can crawl for brand context, OR a description. */
  url?: string;
  description?: string;
  /** Audience hints to bias style choices. */
  audience?: 'k12' | 'undergrad' | 'graduate' | 'professional';
  /** Optional preferred mood. */
  mood?: 'formal' | 'playful' | 'editorial' | 'technical';
  /** Manual or pasted kit payload for passthrough adapters. */
  kit?: Partial<BrandKit>;
}

export interface BrandKit {
  /** Canonical name for this kit, used as a theme id seed. */
  name: string;
  colors: {
    primary: string;
    accent: string;
    background: string;
    text: string;
    muted: string;
  };
  typography: {
    headingFontStack: string;
    bodyFontStack: string;
    headingWeight: string;
    bodyWeight: string;
  };
  imageStyle: {
    descriptor: string;
    avoid: string[];
  };
  voice: {
    tone: string;
    formality: 'casual' | 'mixed' | 'formal';
    avoid: string[];
  };
  source: {
    adapter: string;
    rawInput: BrandKitInput;
    fetchedAt: string;
  };
}

// ── Accessibility (WCAG 2.2 canonical model) ─────────────────────────────────

export * from './accessibility.js';

// ── Update course materials report ───────────────────────────────────────────

export interface ResourceVersionRef {
  id: string;
  version: string;
}

export interface PendingTemplateSelection {
  assignmentName: string;
  verdict: Verdict;
  candidates: Array<{
    templateId: string;
    templateVersion: string;
    reason: string;
  }>;
}

export interface UpdateCourseMaterialsPage {
  assignmentName: string;
  verdict: Verdict;
  templateUsed: ResourceVersionRef;
  themeUsed: ResourceVersionRef;
  promptSetUsed: ResourceVersionRef;
  htmlPath: string;
  status: 'clean' | 'needs-review' | 'skipped';
  needsReviewReasons?: string[];
  autofixApplied?: string[];
  unresolvedImagePrompts?: Array<{
    slot: string;
    prompt: string;
  }>;
}

export interface UpdateCourseMaterialsResult {
  courseId: string;
  semesterId: string;
  pendingSelections?: PendingTemplateSelection[];
  pages: UpdateCourseMaterialsPage[];
  droppedAssignments: Array<{
    name: string;
    rationale: string;
  }>;
  export: {
    exportPath: string;
  };
  summary: {
    totalAssignments: number;
    cleanCount: number;
    needsReviewCount: number;
    droppedCount: number;
    skippedCount: number;
  };
  status: 'complete' | 'pending-selections';
}

// ── Content priority tiers (#66) ─────────────────────────────────────────────

export type Tier = 1 | 2 | 3;

export interface SectionTier {
  heading: string;
  tier: Tier;
  summary: string;
}

export interface PageTiers {
  locked?: boolean;
  sections: SectionTier[];
}

// ── AI Assurance Level (#92) ────────────────────────────────────────────────

export type AiasLevel = 1 | 2 | 3 | 4 | 5;

export interface PageAias {
  level: AiasLevel;
  note: string;
}

// ── Course Learning Outcomes (#91) ──────────────────────────────────────────

export type CloTag = 'core' | 'supporting';

export interface Clo {
  id: string;
  name: string;
  statement: string;
  tag?: CloTag;
}

export interface CourseClos {
  clos: Clo[];
}

export interface PageClos {
  /** Resolved CLO records for the page (joined from catalog by id). */
  resolved: Clo[];
  /** IDs the page referenced that weren't found in the catalog. */
  unknownIds: string[];
}

// ── Canvas host ──────────────────────────────────────────────────────────────

export { normalizeCanvasHost, canvasBaseUrl } from './canvas-host.js';
export { compareByTimestamp } from './compare.js';
export type { SortDirection } from './compare.js';
export { atomicWriteFile, atomicWriteJson } from './atomic-write.js';
export type { AtomicWriteOptions } from './atomic-write.js';
export { splitFrontMatter } from './front-matter.js';
export type { FrontMatterSplit } from './front-matter.js';
export { parseNextCanvasLink, CanvasPaginationOffHostError } from './canvas-pagination.js';
export * from './app-paths.js';
export { remapLegacyPath } from './legacy-path-remap.js';
export { legacyEntryRoot, migrateLegacyAppHome, MIGRATION_JOURNAL_FILE } from './app-home-migration.js';
export type {
  MigrationJournal,
  MigrationOptions,
  MigrationOutcome,
  MigrationRoot,
  MigrationSkipReason,
} from './app-home-migration.js';

// ── Canvas credential stores ─────────────────────────────────────────────────
// Only what the two apps actually call. The rest of canvas-store.ts is internal
// plumbing (file locations, per-store writers, migration internals): publishing
// it widens the npm API for no caller, and some of it — mirrorToInstitution,
// for one — does filesystem writes that only the bridge should drive.

export {
  ccHome,
  migrateCanvasStores,
  readCanonicalCanvas,
  readCanvasStoreJournal,
  writeCanvasConfig,
  writeInstitutionConfig,
} from './canvas-store.js';
export type {
  CanvasStoreJournalRecord,
  CanvasStoreMigrationResult,
} from './canvas-store.js';

// ── Per-module credentials (#201) ────────────────────────────────────────────

export * from './module-credentials.js';
