import type { ComponentType, ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Maximize2, Minimize2 } from "lucide-react";
import { Card } from "@/components/ui/card";

/**
 * Expand / collapse control.
 *
 * The two icons are stacked and cross-faded rather than swapped, so the
 * transition reads as one control changing state instead of two icons
 * replacing each other. Motion is suppressed under prefers-reduced-motion.
 */
function ExpandToggle({ expanded, onToggle }: { expanded: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={expanded}
      aria-label={expanded ? "Collapse chart" : "Expand chart to full width"}
      title={expanded ? "Collapse" : "Expand to full width"}
      className="group relative flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border bg-background text-muted-foreground transition duration-200 hover:border-primary hover:text-primary hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-90 motion-reduce:transition-none"
    >
      <Maximize2
        className={`absolute h-3.5 w-3.5 transition-all duration-300 motion-reduce:transition-none ${
          expanded ? "scale-50 rotate-90 opacity-0" : "scale-100 rotate-0 opacity-100"
        }`}
      />
      <Minimize2
        className={`absolute h-3.5 w-3.5 transition-all duration-300 motion-reduce:transition-none ${
          expanded ? "scale-100 rotate-0 opacity-100" : "scale-50 -rotate-90 opacity-0"
        }`}
      />
    </button>
  );
}

/**
 * Shared shell for every dashboard panel: title row (optional icon, optional
 * right-hand action, optional expand toggle) and a body.
 */
export function ChartCard({
  title,
  description,
  icon: Icon,
  action,
  actionTo,
  actionLabel,
  expanded = false,
  onToggleExpand,
  bodyClassName,
  className,
  children,
}: {
  title: string;
  description?: string;
  icon?: ComponentType<{ className?: string }>;
  /** Custom right-hand control. Takes precedence over actionTo/actionLabel. */
  action?: ReactNode;
  actionTo?: string;
  actionLabel?: string;
  expanded?: boolean;
  /** Omit to hide the expand toggle entirely. */
  onToggleExpand?: () => void;
  bodyClassName?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Card
      className={`flex min-w-0 flex-col p-6 ${expanded ? "ring-1 shadow-md ring-primary/30" : ""} ${className ?? ""}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex items-start gap-2 font-semibold leading-tight">
            {Icon && <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />}
            <span>{title}</span>
          </h3>
          {description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {action ??
            (actionTo && actionLabel ? (
              <Link to={actionTo as never} className="text-xs text-primary hover:underline">
                {actionLabel}
              </Link>
            ) : null)}
          {onToggleExpand && <ExpandToggle expanded={expanded} onToggle={onToggleExpand} />}
        </div>
      </div>
      {/* min-h-0 overrides the flex default of min-height:auto, which would
          otherwise keep this from shrinking below its content's natural size
          — the classic flexbox trap that lets tall content silently blow out
          a card given a fixed height (e.g. a scrollable list: the ancestor's
          h-full has nothing definite to resolve against, so the list renders
          at full height instead of clipping and scrolling). */}
      <div className={`mt-4 min-h-0 min-w-0 flex-1 ${bodyClassName ?? ""}`}>{children}</div>
    </Card>
  );
}
