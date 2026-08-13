import type { ComponentType } from "react";
import { Link } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import {
  Tooltip as UITooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { formatINR } from "@/lib/haryana";
import { toneClasses, type Tone } from "./tone";

function formatValue(value: number, format: "number" | "currency" | "percent") {
  if (format === "currency") return formatINR(value);
  if (format === "percent") return `${Math.round(value * 10) / 10}%`;
  return value.toLocaleString("en-IN");
}

/**
 * A single number: label, value, and a small tone-coloured icon chip.
 *
 * The icon sits on the value's line rather than beside the label, so the
 * label gets the tile's full width. Beside a 36px chip, "Requests for
 * Reassignment" and "Allocated to Proponent" had nowhere to go but an
 * ellipsis. The label box is a fixed two lines tall (clamped, not truncated),
 * which keeps every tile in the row the same height whether its label wraps
 * or not — the reason the old layout forced a single line in the first place.
 */
export function KpiTile({
  icon: Icon,
  label,
  value,
  format = "number",
  tone = "default",
  hint,
  to,
  search,
}: {
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  value: number;
  format?: "number" | "currency" | "percent";
  tone?: Tone;
  hint?: string;
  to?: string;
  search?: Record<string, unknown>;
}) {
  const card = (
    <Card className={`h-full p-4 ${to ? "transition hover:border-primary hover:shadow-sm" : ""}`}>
      <div className="flex h-full flex-col">
        <div className="line-clamp-2 min-h-8 text-xs leading-4 text-muted-foreground">{label}</div>
        {/* mt-auto pins this row to the bottom, so the values line up across
            the row even when one label wraps to two lines and another doesn't. */}
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <div className="min-w-0 truncate text-2xl font-bold leading-none">
            {formatValue(value, format)}
          </div>
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${toneClasses(tone)}`}
          >
            <Icon className="h-[18px] w-[18px]" strokeWidth={2.25} />
          </div>
        </div>
      </div>
    </Card>
  );

  const clickable = to ? (
    <Link to={to as never} search={search as never} className="block h-full">
      {card}
    </Link>
  ) : (
    card
  );

  if (!hint) return clickable;
  return (
    <TooltipProvider delayDuration={150}>
      <UITooltip>
        <TooltipTrigger asChild>{clickable}</TooltipTrigger>
        <TooltipContent className="max-w-xs">{hint}</TooltipContent>
      </UITooltip>
    </TooltipProvider>
  );
}
