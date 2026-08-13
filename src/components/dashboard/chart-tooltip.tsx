import type { ReactNode } from "react";

/**
 * The popover chrome shared by every chart tooltip on the dashboard.
 * Previously copy-pasted at each tooltip renderer, which let them drift.
 */
export function ChartTooltipShell({ children }: { children: ReactNode }) {
  return <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-md">{children}</div>;
}
