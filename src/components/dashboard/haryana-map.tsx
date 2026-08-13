import { useRef, useState } from "react";
import { DISTRICT_SHAPES, HARYANA_VIEWBOX } from "./haryana-districts";
import { bucketForCount } from "@/lib/dashboard-metrics";
import { MAP_RAMP, MAP_ZERO } from "@/lib/chart-palette";

/**
 * Sequential ramp from the shared palette. Index 0 is a near-neutral kept out
 * of the ramp so "no projects" reads as empty rather than as a low value — the
 * distinction the legend's separate 0 swatch reinforces.
 */
const SCALE = [MAP_ZERO, ...MAP_RAMP];

function districtFill(count: number | undefined): string {
  return SCALE[bucketForCount(count)];
}

/** Width / height of the 568x675 viewBox — the outline is portrait. */
const MAP_ASPECT = 568 / 675;

export type DistrictDatum = {
  /** The value the choropleth colours by — reflects the active filter. */
  count: number;
  /** Total across every stage, ignoring the filter. */
  total: number;
  /** Per-stage split, for the tooltip. Only non-zero stages need be present. */
  breakdown: { label: string; value: number; color: string }[];
};

type HoverState = { name: string; datum: DistrictDatum | null; x: number; y: number };

export function HaryanaMap({
  values,
  metricLabel,
  selected,
  onSelect,
  className,
}: {
  /** District name (matching the haryana_district enum) → datum. */
  values: Record<string, DistrictDatum>;
  /** What `count` represents right now, e.g. "Active" — used in the tooltip. */
  metricLabel?: string;
  selected?: string | null;
  onSelect?: (district: string) => void;
  /**
   * Sizing is entirely CSS-driven via `aspect-ratio` rather than a
   * JS-computed pixel height: below `lg` the box is width-bound (fills its
   * column, height follows from the ratio) so it fits a stacked mobile
   * layout; at `lg` the caller instead constrains height (e.g. a viewport
   * height clamp) and width follows — that's what lets the map fill however
   * much vertical space a laptop screen actually has instead of a fixed
   * pixel guess that's either too small on a big monitor or clipped on a
   * shorter one. Pass height/width utilities (and flex/aspect overrides) to
   * pick the mode; defaults handle the common width-bound case.
   */
  className?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<HoverState | null>(null);

  const track = (name: string, datum: DistrictDatum | null) => (e: React.MouseEvent) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    setHover({ name, datum, x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  return (
    <div
      ref={wrapRef}
      style={{ aspectRatio: MAP_ASPECT }}
      className={`relative mx-auto w-full max-w-sm shrink-0 ${className ?? "lg:mx-0 lg:w-auto lg:max-w-none lg:min-h-0 lg:flex-1"}`}
    >
      {/*
        The viewBox is portrait (568x675); the wrapper above carries the
        aspect ratio, so the SVG just fills it.
      */}
      <svg
        viewBox={HARYANA_VIEWBOX}
        preserveAspectRatio="xMidYMid meet"
        className="h-full w-full"
        role="img"
        aria-label="Projects by district across Haryana"
      >
        {DISTRICT_SHAPES.map((s) => {
          const datum = values[s.name] ?? null;
          const count = datum?.count ?? 0;
          const isSelected = selected === s.name;
          return (
            <path
              key={s.key}
              d={s.d}
              fill={districtFill(count)}
              stroke={isSelected ? "var(--accent)" : "#ffffff"}
              strokeWidth={isSelected ? 2.4 : 1.1}
              className="cursor-pointer transition-[filter] hover:brightness-95"
              onMouseMove={track(s.name, datum)}
              onMouseLeave={() => setHover(null)}
              onClick={() => onSelect?.(s.name)}
            >
              <title>{`${s.name}: ${count}`}</title>
            </path>
          );
        })}
      </svg>

      {hover && (
        <div
          className="pointer-events-none absolute z-10 min-w-[11rem] -translate-x-1/2 -translate-y-[110%] rounded-md border bg-popover px-3 py-2 text-xs shadow-md"
          style={{ left: hover.x, top: hover.y }}
        >
          <div className="font-semibold">{hover.name}</div>
          <div className="mt-0.5 text-muted-foreground">
            {(hover.datum?.count ?? 0) === 0
              ? `No ${metricLabel ? metricLabel.toLowerCase() : ""} projects`.replace("  ", " ")
              : `${hover.datum?.count} ${metricLabel ? `${metricLabel.toLowerCase()} ` : ""}project${
                  hover.datum?.count === 1 ? "" : "s"
                }`}
          </div>
          {hover.datum && hover.datum.breakdown.length > 0 && (
            <div className="mt-1.5 space-y-0.5 border-t pt-1.5">
              {hover.datum.breakdown.map((b) => (
                <div key={b.label} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-1.5">
                    <span
                      className="inline-block h-2 w-2 rounded-sm"
                      style={{ background: b.color }}
                      aria-hidden
                    />
                    {b.label}
                  </span>
                  <span className="font-medium tabular-nums">{b.value}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Discrete 0 / 1 / 2 / 3 / 4+ legend matching the map's buckets. */
export function MapLegend() {
  return (
    <div className="flex items-center gap-3 text-xs text-muted-foreground">
      <span>Projects</span>
      <div className="flex items-center gap-1">
        {SCALE.map((color, i) => (
          <span key={color} className="flex flex-col items-center gap-1">
            <span
              className="block h-3 w-6 rounded-sm border border-border"
              style={{ background: color }}
            />
            <span className="text-[10px]">{i === SCALE.length - 1 ? "4+" : i}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
