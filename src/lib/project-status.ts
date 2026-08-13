import type { Database } from "@/integrations/supabase/types";

type ProjectRow = Database["public"]["Tables"]["projects"]["Row"];

/** The subset of a project row needed to classify it. */
export type ProjectStatusFields = Pick<
  ProjectRow,
  "approval_status" | "project_status" | "assigned_business_id"
>;

// ============================================================================
// KPI predicates — deliberately OVERLAPPING views of the portfolio.
//
// These answer "how many projects are in this condition?" and a project can
// satisfy several at once (an allocated project is also an approved project).
// Use them for tiles and list tabs — never to build a pie/donut.
// ============================================================================

export const isUnderApproval = (p: ProjectStatusFields) => p.approval_status === "under_approval";

/** Approved and still live — excludes archived so the tile matches the tab. */
export const isApprovedLive = (p: ProjectStatusFields) =>
  p.approval_status === "approved" && p.project_status !== "archived";

/** A proponent is assigned and the project is not yet archived. */
export const isAllocated = (p: ProjectStatusFields) =>
  !!p.assigned_business_id && p.project_status !== "archived";

/** Approved, no proponent yet, not archived — the pipeline's stall point. */
export const isUnallocated = (p: ProjectStatusFields) =>
  p.approval_status === "approved" && !p.assigned_business_id && p.project_status !== "archived";

export const isActive = (p: ProjectStatusFields) => p.project_status === "in_progress";

/** Completed projects auto-archive, so both states count as finished. */
export const isCompleted = (p: ProjectStatusFields) =>
  p.project_status === "completed" || p.project_status === "archived";

export const isRejectedOrRevision = (p: ProjectStatusFields) =>
  p.approval_status === "rejected" || p.approval_status === "needs_revision";

// ============================================================================
// Lifecycle partition — MUTUALLY EXCLUSIVE and exhaustive.
//
// Every project falls into exactly one bucket, so these counts always sum to
// the total and their shares always sum to 100%. This is the only correct
// input for the "Projects by Status" donut.
//
// Note: "reassignment requested" is a FLAG on an allocated/active project
// (`reassignment_requested_at`), not a lifecycle stage. It overlays two of
// these buckets, so it belongs on a KPI tile and must never be a slice here.
// ============================================================================

export const LIFECYCLE_STAGES = [
  "under_approval",
  "rejected_revision",
  "unallocated",
  "allocated",
  "active",
  "completed",
] as const;

export type LifecycleStage = (typeof LIFECYCLE_STAGES)[number];

export const LIFECYCLE_LABEL: Record<LifecycleStage, string> = {
  under_approval: "Under Approval",
  rejected_revision: "Rejected / Needs Revision",
  unallocated: "Approved · Unallocated",
  allocated: "Allocated",
  active: "Active",
  completed: "Completed",
};

/**
 * Classify a project into exactly one lifecycle stage.
 *
 * Order matters: terminal and more-specific states are tested first so the
 * final `unallocated` branch acts as the catch-all. Every project matches.
 */
export function lifecycleStage(p: ProjectStatusFields): LifecycleStage {
  if (isCompleted(p)) return "completed";
  if (isRejectedOrRevision(p)) return "rejected_revision";
  if (isUnderApproval(p)) return "under_approval";
  if (isActive(p)) return "active";
  if (p.assigned_business_id) return "allocated";
  return "unallocated";
}

/** Count projects per lifecycle stage. Counts always sum to `projects.length`. */
export function lifecycleBreakdown<T extends ProjectStatusFields>(projects: T[]) {
  const counts = Object.fromEntries(LIFECYCLE_STAGES.map((s) => [s, 0])) as Record<
    LifecycleStage,
    number
  >;
  for (const p of projects) counts[lifecycleStage(p)] += 1;
  return counts;
}
