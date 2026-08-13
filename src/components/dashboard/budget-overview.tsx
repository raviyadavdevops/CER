import type { ComponentType } from "react";
import { HandCoins, PiggyBank, Wallet } from "lucide-react";
import { formatINR } from "@/lib/haryana";
import { pct1 } from "@/lib/dashboard-metrics";
import { toneClasses, toneText, type Tone } from "./tone";

function Figure({
  icon: Icon,
  value,
  label,
  caption,
  tone,
}: {
  icon: ComponentType<{ className?: string }>;
  value: number;
  label: string;
  caption: string;
  tone: Tone;
}) {
  return (
    <div className="min-w-0 rounded-xl border bg-background/60 p-3">
      <div className="flex items-center gap-2">
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${toneClasses(tone)}`}
        >
          <Icon className="h-4 w-4" />
        </span>
        <span className="truncate text-xs font-medium text-muted-foreground">{label}</span>
      </div>
      <div className="mt-2 truncate text-xl font-bold leading-none">{formatINR(value)}</div>
      <div className={`mt-1.5 truncate text-[11px] font-medium ${toneText(tone)}`}>{caption}</div>
    </div>
  );
}

/**
 * Total / allocated / unallocated CER budget as three figures over a single
 * stacked bar showing how much of the pot has actually reached a proponent.
 *
 * Each figure carries its own share of the total, so the bar and the numbers
 * answer the same question two ways — the bar for shape at a glance, the
 * captions for the exact split. Needs a card wide enough for three figures
 * side by side without clipping; below `sm` they stack.
 */
export function BudgetOverview({
  total,
  allocated,
  unallocated,
}: {
  total: number;
  allocated: number;
  unallocated: number;
}) {
  const allocatedPct = pct1(allocated, total);
  const unallocatedPct = total > 0 ? Math.round((100 - allocatedPct) * 10) / 10 : 0;

  return (
    <div className="flex h-full flex-col justify-between gap-5">
      {/* Short labels: "Unallocated Budget" wraps to two lines in a third of
          the card and leaves the three figures on uneven baselines. */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Figure
          icon={Wallet}
          value={total}
          label="Total CER Budget"
          caption="Committed across all projects"
          tone="default"
        />
        <Figure icon={HandCoins} value={allocated} label="Allocated" caption="" tone="success" />
        <Figure
          icon={PiggyBank}
          value={unallocated}
          label="Unallocated"
          caption=""
          tone="secondary"
        />
      </div>

      <div>
        {/* Stacked bar: green for allocated, grey for unallocated. Percentage overlaid on bar. */}
        <div className="relative flex h-6 w-full overflow-hidden rounded-full bg-muted ring-1 ring-inset ring-border">
          <div
            className="flex items-center pl-2 bg-success transition-[width] duration-500"
            style={{ width: `${Math.min(allocatedPct, 100)}%` }}
          >
            <span className="text-sm font-semibold text-white whitespace-nowrap">
              {allocatedPct}% Allocated
            </span>
          </div>
          <div className="flex-1 bg-secondary/25" />
        </div>

        {/* <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-success" aria-hidden />
            Allocated <span className="font-semibold text-foreground">{formatINR(allocated)}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-sm bg-secondary/25 ring-1 ring-border"
              aria-hidden
            />
            Unallocated{" "}
            <span className="font-semibold text-foreground">{formatINR(unallocated)}</span>
          </span>
        </div> */}
      </div>
    </div>
  );
}
