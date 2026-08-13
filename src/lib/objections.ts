/**
 * Pure logic behind the Objections page.
 *
 * The question the page has to answer is "which of these has the proponent
 * actually answered since I wrote?" — not "which has a reply on it". A reply
 * that predates the latest objection answers an *earlier* round, so comparing
 * the two timestamps is what separates "needs my attention" from "still
 * waiting on them". Without that the officer has to open every project to
 * find out which ones moved.
 */

import type { ReviewThreadEntry } from "./activity-feed";

export type ObjectionRow = {
  id: string;
  milestone: string;
  description: string | null;
  progress_percent: number | null;
  verifier_comment: string | null;
  verification_status: string;
  verified_at: string | null;
  business_response: string | null;
  business_responded_at: string | null;
  review_thread: unknown;
  created_at: string;
  project_id: string;
  projects: { project_code: string; title: string } | null;
};

export type ObjectionSummary = {
  /** When the officer last asked — thread entry, else the verification time. */
  askedAt: string;
  askedText: string | null;
  askedBy: string | null;
  repliedAt: string | null;
  repliedText: string | null;
  repliedBy: string | null;
  /** True only when the reply came AFTER the latest objection. */
  answered: boolean;
  replyCount: number;
  /** Newest activity of any kind — what the list sorts on. */
  lastAt: string;
};

function parseThread(raw: unknown): ReviewThreadEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (e): e is ReviewThreadEntry =>
      !!e && typeof e === "object" && typeof (e as ReviewThreadEntry).message === "string",
  );
}

export function summariseObjection(o: ObjectionRow): ObjectionSummary {
  const thread = parseThread(o.review_thread);
  const govEntries = thread.filter((e) => e.role === "government" && e.at);
  const bizEntries = thread.filter((e) => e.role === "business" && e.at);

  const lastGov = govEntries.at(-1) ?? null;
  const lastBiz = bizEntries.at(-1) ?? null;

  // Fall back to the flat columns for updates created before threads existed.
  const askedAt = lastGov?.at ?? o.verified_at ?? o.created_at;
  const askedText = lastGov?.message ?? o.verifier_comment ?? null;
  const askedBy = lastGov?.author ?? null;

  const repliedAt = lastBiz?.at ?? o.business_responded_at ?? null;
  const repliedText = lastBiz?.message ?? o.business_response ?? null;
  const repliedBy = lastBiz?.author ?? null;

  const answered =
    !!repliedAt && !!askedAt && new Date(repliedAt).getTime() > new Date(askedAt).getTime();

  return {
    askedAt,
    askedText,
    askedBy,
    repliedAt,
    repliedText,
    repliedBy,
    answered,
    replyCount: bizEntries.length || (o.business_response ? 1 : 0),
    lastAt: answered ? repliedAt! : askedAt,
  };
}
