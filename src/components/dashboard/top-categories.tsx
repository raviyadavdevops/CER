import { formatINR } from "@/lib/haryana";
import { pct1 } from "@/lib/dashboard-metrics";
import { BAR_HUE } from "@/lib/chart-palette";

export type CategoryBudget = { name: string; amount: number };

/**
 * Categories ranked by allocated budget — answers "where is the money going?",
 * which the project-count chart cannot: a handful of large infrastructure
 * projects can outweigh many small ones.
 *
 * One hue for every bar: length already encodes the amount, so per-category
 * colours would re-encode it and imply an identity distinction that is not the
 * point of this chart.
 */
export function TopCategories({
  items,
  total,
  columns = false,
}: {
  items: CategoryBudget[];
  total: number;
  /**
   * Flow into multiple columns once the card is wide enough. Used when the
   * panel is expanded to full width and showing every funded category — a
   * single column there would run far down the page beside empty space.
   */
  columns?: boolean;
}) {
  if (items.length === 0) {
    return (
      <div className="py-8 text-center text-sm text-muted-foreground">No budget allocated yet.</div>
    );
  }

  return (
    <ul
      className={
        columns
          ? "@container columns-1 gap-x-8 space-y-3.5 sm:columns-2 xl:columns-3"
          : "space-y-3.5"
      }
    >
      {items.map((item) => {
        const share = pct1(item.amount, total);
        return (
          <li key={item.name} className={columns ? "break-inside-avoid" : undefined}>
            <div className="flex items-baseline justify-between gap-3 text-xs">
              <span className="min-w-0 truncate font-medium">{item.name}</span>
              <span className="shrink-0 tabular-nums">
                {formatINR(item.amount)}
                <span className="ml-1 text-muted-foreground">({share}%)</span>
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full transition-[width]"
                style={{ width: `${Math.min(share, 100)}%`, background: BAR_HUE }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
