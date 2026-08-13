/**
 * Builds the dashboard's activity feed.
 *
 * `project_status_history` alone is a thin feed: it records project-level
 * transitions, which are almost entirely officer actions and trigger-driven
 * state changes. It never shows a proponent filing a progress update or the
 * review conversation that follows — the day-to-day work the portal exists to
 * track. This merges both sources into one time-ordered stream so the feed
 * reflects what people actually did.
 *
 * Pure: everything here operates on rows already fetched by react-query.
 */

export type ReviewThreadEntry = {
  role: "government" | "business";
  /** info_request | objection | comment | response */
  kind: string;
  author: string;
  message: string;
  at: string;
};

export type ActivityItem = {
  id: string;
  action: string;
  created_at: string;
  officer_name: string | null;
  projectCode: string | null;
  projectTitle: string | null;
  /** One line of context — the milestone, or the message that was posted. */
  detail?: string | null;
};

export type StatusHistoryRow = {
  id: string;
  project_id: string;
  action: string;
  officer_name: string | null;
  created_at: string;
  projects: { project_code: string; title: string } | null;
};

export type UpdateFeedRow = {
  id: string;
  project_id: string;
  milestone: string;
  description: string | null;
  progress_percent: number | null;
  created_at: string;
  business_user_id: string | null;
  business_response: string | null;
  business_responded_at: string | null;
  verification_status: string;
  verifier_comment: string | null;
  verified_at: string | null;
  verified_by: string | null;
  auto_approved: boolean | null;
  review_thread: unknown;
  projects: { project_code: string; title: string } | null;
};

/** `review_thread` is a JSON column, so it arrives untyped and unvalidated. */
function parseThread(raw: unknown): ReviewThreadEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (e): e is ReviewThreadEntry =>
      !!e && typeof e === "object" && typeof (e as ReviewThreadEntry).message === "string",
  );
}

/** Maps a thread entry's `kind` onto a feed action key. */
function threadAction(entry: ReviewThreadEntry): string {
  if (entry.role === "business") return "update_response";
  if (entry.kind === "objection") return "update_objection";
  if (entry.kind === "info_request") return "update_info_request";
  return "update_comment";
}

/** Trims a message to one feed line — the full text lives on the project page. */
function oneLine(text: string | null | undefined, max = 140): string | null {
  if (!text) return null;
  const flat = text.replace(/\s+/g, " ").trim();
  if (!flat) return null;
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

/**
 * Flatten one progress update into every event it represents: the filing
 * itself, each message in the review thread, and the verdict.
 */
function updateEvents(u: UpdateFeedRow, nameFor: (id: string | null) => string | null) {
  const code = u.projects?.project_code ?? null;
  const title = u.projects?.title ?? null;
  const progress = u.progress_percent == null ? "" : ` · ${u.progress_percent}%`;
  const items: ActivityItem[] = [];

  items.push({
    id: `u:${u.id}:filed`,
    action: "update_submitted",
    created_at: u.created_at,
    officer_name: nameFor(u.business_user_id),
    projectCode: code,
    projectTitle: title,
    detail: `${u.milestone}${progress}${
      oneLine(u.description, 80) ? ` — ${oneLine(u.description, 80)}` : ""
    }`,
  });

  const thread = parseThread(u.review_thread);
  thread.forEach((e, i) => {
    if (!e.at) return; // legacy entries carry no timestamp — nothing to sort by
    items.push({
      id: `u:${u.id}:t${i}`,
      action: threadAction(e),
      created_at: e.at,
      officer_name: e.author || null,
      projectCode: code,
      projectTitle: title,
      detail: oneLine(e.message),
    });
  });

  // Pre-thread updates kept the conversation in two flat columns. Replay them
  // only when there is no thread, otherwise every message would appear twice.
  if (thread.length === 0) {
    if (u.verifier_comment && u.verified_at) {
      items.push({
        id: `u:${u.id}:legacy-comment`,
        action:
          u.verification_status === "rejected"
            ? "update_objection"
            : u.verification_status === "info_requested"
              ? "update_info_request"
              : "update_comment",
        created_at: u.verified_at,
        officer_name: nameFor(u.verified_by),
        projectCode: code,
        projectTitle: title,
        detail: oneLine(u.verifier_comment),
      });
    }
    if (u.business_response && u.business_responded_at) {
      items.push({
        id: `u:${u.id}:legacy-response`,
        action: "update_response",
        created_at: u.business_responded_at,
        officer_name: nameFor(u.business_user_id),
        projectCode: code,
        projectTitle: title,
        detail: oneLine(u.business_response),
      });
    }
  }

  // An approval is a verdict, not a message, so it is never in the thread.
  if (u.verification_status === "approved" && u.verified_at) {
    items.push({
      id: `u:${u.id}:approved`,
      action: u.auto_approved ? "update_auto_approved" : "update_approved",
      created_at: u.verified_at,
      officer_name: u.auto_approved ? null : nameFor(u.verified_by),
      projectCode: code,
      projectTitle: title,
      detail: `${u.milestone}${progress}`,
    });
  }

  return items;
}

/**
 * Merge project transitions and progress-update events into one feed, newest
 * first. `profiles` maps a user id to a display name; ids missing from it
 * (RLS may hide other users' profiles) simply render without a name.
 */
export function buildActivityFeed({
  history,
  updates,
  profiles,
  limit = 150,
}: {
  history: StatusHistoryRow[];
  updates: UpdateFeedRow[];
  profiles?: Map<string, string>;
  limit?: number;
}): ActivityItem[] {
  const nameFor = (id: string | null) => (id ? (profiles?.get(id) ?? null) : null);

  const fromHistory: ActivityItem[] = history.map((r) => ({
    id: `h:${r.id}`,
    action: r.action,
    created_at: r.created_at,
    officer_name: r.officer_name,
    projectCode: r.projects?.project_code ?? null,
    projectTitle: r.projects?.title ?? null,
  }));

  const fromUpdates = updates.flatMap((u) => updateEvents(u, nameFor));

  return [...fromHistory, ...fromUpdates]
    .filter((i) => !!i.created_at && Number.isFinite(new Date(i.created_at).getTime()))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, limit);
}
