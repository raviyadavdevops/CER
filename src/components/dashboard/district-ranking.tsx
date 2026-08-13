import { Link } from "@tanstack/react-router";
import { HARYANA_DISTRICTS } from "@/lib/haryana";

/**
 * Every district ranked by project count.
 *
 * Laid out with CSS multi-column rather than a grid so the ranking reads
 * top-to-bottom down each column (1-8, then 9-16, then 17-23). A grid would
 * flow row-wise, putting 1, 2, 3 side by side, which makes an ordered list
 * much harder to scan.
 */
export function DistrictRanking({
  values,
}: {
  /** District name → project count. Raw counts, not map-aliased. */
  values: Record<string, number>;
}) {
  const rows = HARYANA_DISTRICTS.map((name) => ({ name, count: values[name] ?? 0 })).sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name),
  );

  return (
    <div className="@container">
      {/* Two columns once the card is wide enough — with 23 rows this keeps
          the list roughly as tall as the map it sits beside, instead of one
          long column running well past it. */}
      <ol className="columns-1 gap-x-8 @md:columns-2">
        {rows.map((r, i) => (
          <li key={r.name} className="break-inside-avoid">
            <Link
              to="/projects"
              search={{ tab: "all", district: r.name } as never}
              className="-mx-2 flex items-center gap-2.5 rounded px-2 py-[9px] text-sm hover:bg-muted/50"
            >
              <span className="w-6 shrink-0 tabular-nums text-muted-foreground">{i + 1}.</span>
              <span className="min-w-0 flex-1 truncate">{r.name}</span>
              <span className="shrink-0 text-right font-semibold tabular-nums">{r.count}</span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
