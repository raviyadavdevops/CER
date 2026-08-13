import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { pct1 } from "@/lib/dashboard-metrics";
import { ChartTooltipShell } from "./chart-tooltip";

export type DonutSlice = { name: string; value: number; color: string };

function DonutTooltip({
  active,
  payload,
  total,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number }>;
  total: number;
}) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  const count = Number(item.value ?? 0);
  return (
    <ChartTooltipShell>
      <div className="font-semibold">{item.name}</div>
      <div className="mt-1">
        Projects: <span className="font-medium">{count}</span>
      </div>
      <div>
        Share: <span className="font-medium">{pct1(count, total)}%</span>
      </div>
    </ChartTooltipShell>
  );
}

/**
 * Donut with a centre total and a legend listing every slice with its count
 * and share. Slices must partition the total for the shares to sum to 100% —
 * see `lifecycleBreakdown()` for the status version.
 *
 * Layout is driven by CONTAINER queries, not viewport breakpoints: the legend
 * sits below the donut in a narrow card and moves beside it (then to two
 * columns) as the card itself gets wider. That keeps labels from clipping in
 * a one-third-width slot and lets the expanded view use the extra room.
 */
export function Donut({
  data,
  legend,
  total,
  totalLabel = "Total",
  onSliceClick,
  onLegendClick,
  isLegendClickable,
  emptyLabel = "No data yet",
  size = "default",
}: {
  data: DonutSlice[];
  /**
   * Rows to list beside the ring, when they differ from the slices.
   *
   * The ring can only carry as many entries as the palette has distinct hues
   * (past that the tail folds into one grey "Other" wedge), but the legend has
   * no such limit — it can enumerate every entry, with the folded ones sharing
   * the grey swatch so it stays obvious which wedge they landed in. Defaults
   * to `data`, i.e. legend mirrors the ring.
   */
  legend?: DonutSlice[];
  total: number;
  totalLabel?: string;
  onSliceClick?: (name: string) => void;
  onLegendClick?: (name: string) => void;
  /**
   * Whether a given legend row leads anywhere. Rows that don't (the folded
   * "Other" wedge, which is not a real category) render without the pointer
   * and hover, so the affordance never promises a navigation that no-ops.
   */
  isLegendClickable?: (name: string) => boolean;
  emptyLabel?: string;
  size?: "default" | "large";
}) {
  const drawable = data.filter((d) => d.value > 0);
  const rows = legend ?? data;
  const dim = size === "large" ? "h-56 w-56" : "h-44 w-44";
  const radii = size === "large" ? { inner: 68, outer: 104 } : { inner: 52, outer: 80 };

  return (
    <div className="@container h-full">
      <div className="flex h-full flex-col items-center gap-5 overflow-hidden @md:flex-row @md:items-center">
        <div className={`relative shrink-0 ${dim}`}>
          {drawable.length === 0 ? (
            <div className="flex h-full w-full items-center justify-center rounded-full border-[14px] border-muted p-4 text-center text-xs text-muted-foreground">
              {emptyLabel}
            </div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={drawable}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={radii.inner}
                    outerRadius={radii.outer}
                    paddingAngle={1}
                    isAnimationActive
                    animationDuration={400}
                    onClick={(slice) => {
                      const name = (slice as { name?: string } | null)?.name;
                      if (name) onSliceClick?.(name);
                    }}
                    className={onSliceClick ? "cursor-pointer" : undefined}
                  >
                    {drawable.map((d) => (
                      <Cell key={d.name} fill={d.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<DonutTooltip total={total} />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span
                  className={`font-bold leading-none ${size === "large" ? "text-3xl" : "text-2xl"}`}
                >
                  {total.toLocaleString("en-IN")}
                </span>
                <span className="mt-1 text-xs text-muted-foreground">{totalLabel}</span>
              </div>
            </>
          )}
        </div>

        <ul className="grid min-h-0 w-full min-w-0 flex-1 grid-cols-1 gap-x-6 gap-y-1.5 overflow-y-auto @2xl:grid-cols-2 @5xl:grid-cols-3">
          {rows.map((d) => {
            const clickable = !!onLegendClick && (isLegendClickable?.(d.name) ?? true);
            return (
              <li
                key={d.name}
                className={`flex items-start gap-2 rounded px-2 py-1 text-xs ${
                  clickable ? "cursor-pointer hover:bg-muted/50" : ""
                }`}
                onClick={clickable ? () => onLegendClick?.(d.name) : undefined}
              >
                <span
                  className="mt-[5px] h-2.5 w-2.5 shrink-0 rounded-sm"
                  style={{ background: d.color }}
                  aria-hidden
                />
                <span className="min-w-0 flex-1 leading-snug text-muted-foreground">{d.name}</span>
                <span className="shrink-0 font-medium tabular-nums">{d.value}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  ({pct1(d.value, total)}%)
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
