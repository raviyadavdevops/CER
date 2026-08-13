/**
 * Pure helpers for the dashboard. No React, no Supabase — everything here
 * operates on arrays already fetched by react-query.
 */

import { OTHER_GRAY } from "@/lib/chart-palette";

/** Percentage of `n` out of `d`, guarding divide-by-zero. */
export function pct(n: number, d: number): number {
  if (!d || !Number.isFinite(d)) return 0;
  const v = (n / d) * 100;
  return Number.isFinite(v) ? v : 0;
}

/** Percentage rounded to one decimal, e.g. `28.6`. */
export function pct1(n: number, d: number): number {
  return Math.round(pct(n, d) * 10) / 10;
}

export type Delta = {
  /** Percent change, or null when the baseline was zero (i.e. brand new). */
  pct: number | null;
  direction: "up" | "down" | "flat";
};

/**
 * Period-over-period change.
 *
 * Returns `null` when there is no baseline to compare against — the caller
 * must render an em-dash rather than inventing a flat 0%. This matters here:
 * `project_status_history` only exists from its migration onward, so older
 * projects genuinely have no prior-period data.
 */
export function periodDelta(current: number, previous: number | null | undefined): Delta | null {
  if (previous === null || previous === undefined) return null;
  if (previous === 0) {
    if (current === 0) return { pct: 0, direction: "flat" };
    // Growth from zero has no meaningful percentage — flag it as new instead.
    return { pct: null, direction: "up" };
  }
  const change = ((current - previous) / previous) * 100;
  const rounded = Math.round(change * 10) / 10;
  return {
    pct: Math.abs(rounded),
    direction: rounded > 0 ? "up" : rounded < 0 ? "down" : "flat",
  };
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Compact relative time: "just now", "5 minutes ago", "2 hours ago", "3 days ago". */
export function relativeTime(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return "";
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return "";
  const diff = now.getTime() - then;
  if (diff < MINUTE) return "just now";
  if (diff < HOUR) {
    const m = Math.floor(diff / MINUTE);
    return `${m} minute${m === 1 ? "" : "s"} ago`;
  }
  if (diff < DAY) {
    const h = Math.floor(diff / HOUR);
    return `${h} hour${h === 1 ? "" : "s"} ago`;
  }
  if (diff < 30 * DAY) {
    const d = Math.floor(diff / DAY);
    return `${d} day${d === 1 ? "" : "s"} ago`;
  }
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Whole days between two instants, floored at 0. */
export function daysBetween(from: string | Date, to: string | Date): number {
  const a = new Date(from).getTime();
  const b = new Date(to).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.max(0, Math.round((b - a) / DAY));
}

/** Instant `days` before `now` — used to split current vs previous periods. */
export function daysAgo(days: number, now: Date = new Date()): Date {
  return new Date(now.getTime() - days * DAY);
}

// ---------------------------------------------------------------------------
// District mapping
// ---------------------------------------------------------------------------

/**
 * Districts that the choropleth has no polygon for, folded onto the shape they
 * sit inside. The portal tracks 23 districts; the base map carries 22 outlines,
 * so Hansi (carved out of Hisar) is drawn within Hisar. Without this alias its
 * projects would silently vanish from the map.
 *
 * This affects DRAWING only — coverage counts use the full 23, so a project in
 * Hansi still counts as its own district covered.
 */
export const DISTRICT_ALIASES: Record<string, string> = {
  Hansi: "Hisar",
};

/** Resolve a stored district value to the name the map can actually draw. */
export function resolveDistrict(name: string): string {
  return DISTRICT_ALIASES[name] ?? name;
}

/** Districts the portal tracks — the denominator for coverage. */
export const TOTAL_DISTRICT_COUNT = 23;

/** Districts the base map has an outline for. */
export const MAPPED_DISTRICT_COUNT = 22;

/** Districts drawn inside another shape, for the map's footnote. */
export const ALIASED_DISTRICTS = Object.entries(DISTRICT_ALIASES);

// ---------------------------------------------------------------------------
// Choropleth scale
// ---------------------------------------------------------------------------

/** Discrete legend buckets: 0, 1, 2, 3, 4+. */
export const CHOROPLETH_BUCKETS = [0, 1, 2, 3, 4] as const;

/** Index into the choropleth scale for a given count. */
export function bucketForCount(n: number | undefined): number {
  if (!n || n <= 0) return 0;
  return Math.min(n, 4);
}

// ---------------------------------------------------------------------------
// Slice shaping
// ---------------------------------------------------------------------------

/**
 * Fold everything past the top `max` into a single "Other" slice.
 *
 * With 15 CER categories an untrimmed donut is a ring of near-invisible
 * slivers under a legend tall enough to dwarf the chart. Keeping the leaders
 * distinct and grouping the tail preserves the shape of the distribution; the
 * full list is still one click away in the expanded panel.
 *
 * Expects `slices` already sorted descending by value.
 */
export function collapseTail<T extends { name: string; value: number; color: string }>(
  slices: T[],
  max: number,
  otherColor: string = OTHER_GRAY,
): T[] {
  if (slices.length <= max) return slices;
  const head = slices.slice(0, max - 1);
  const tail = slices.slice(max - 1);
  return [
    ...head,
    {
      name: `Other (${tail.length} categories)`,
      value: tail.reduce((s, d) => s + d.value, 0),
      color: otherColor,
    } as T,
  ];
}
