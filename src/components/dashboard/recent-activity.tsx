import { Link } from "@tanstack/react-router";
import { relativeTime } from "@/lib/dashboard-metrics";
import type { ActivityItem } from "@/lib/activity-feed";
import { activityMeta } from "./activity-meta";
import { toneClasses } from "./tone";

export type { ActivityItem } from "@/lib/activity-feed";

/**
 * Audit-trail feed built by `buildActivityFeed()` — project transitions plus
 * progress-update events. Each row states what happened to which project and
 * when — the project title leads because that is what a reader scans for.
 *
 * Two layouts: the default lays out with CSS multi-column so a full-width
 * card fills with content instead of one narrow list running down the left
 * with empty space beside it. `scrollable` instead keeps a single column and
 * fills whatever height the card was stretched to (matching a sibling card in
 * the same grid row) and scrolls through the rest, for a narrower card that
 * should read top-to-bottom rather than spread sideways.
 */
export function RecentActivity({
  items,
  scrollable = false,
}: {
  items: ActivityItem[];
  scrollable?: boolean;
}) {
  if (items.length === 0) {
    return (
      <div className="py-8 text-center text-sm text-muted-foreground">No recent activity.</div>
    );
  }

  return (
    <div className={scrollable ? "h-full" : "@container"}>
      <ul
        className={
          scrollable
            ? // px-2 offsets each row's -mx-2 hover bleed; without it the rows
              // are wider than the list and force a horizontal scrollbar.
              "h-full overflow-y-auto overflow-x-hidden px-2 -mx-2"
            : "columns-1 gap-x-6 @xl:columns-2"
        }
      >
        {items.map((item) => {
          const meta = activityMeta(item.action);
          const Icon = meta.icon;
          const title = item.projectTitle ?? "Untitled project";

          const row = (
            <div className="flex items-start gap-3">
              <span
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${toneClasses(meta.tone)}`}
              >
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                {/* Project titles here run long ("Community Toilet Complex and
                    Drainage Upgrade"), so they wrap to two lines rather than
                    truncating — a column of rows all ending in an ellipsis
                    tells the reader nothing. The action moves to the meta line
                    below, where it no longer competes for the same row. */}
                <div className="line-clamp-2 text-sm font-medium leading-snug">{title}</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground/70">{meta.label}</span>
                  {" · "}
                  {relativeTime(item.created_at)}
                  {item.officer_name ? ` · ${item.officer_name}` : ""}
                </div>
                {/* The milestone, or the message that was posted — without it
                    a run of "Objection raised on update" rows are
                    indistinguishable from one another. */}
                {item.detail && (
                  <div className="mt-1 line-clamp-2 text-xs leading-snug text-muted-foreground/80">
                    {item.detail}
                  </div>
                )}
              </div>
            </div>
          );

          return (
            <li key={item.id} className="mb-3 break-inside-avoid">
              {item.projectCode ? (
                <Link
                  to="/projects/$code"
                  params={{ code: item.projectCode }}
                  className="-mx-2 block rounded px-2 py-1.5 hover:bg-muted/40"
                >
                  {row}
                </Link>
              ) : (
                <div className="-mx-2 px-2 py-1.5">{row}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
