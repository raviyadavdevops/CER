import { useEffect, useLayoutEffect, useRef, useState } from "react";

type Rect = { left: number; top: number; width: number; height: number };

/**
 * A filter rendered as tabs with one pill sliding smoothly to the active
 * option, instead of a row of radio buttons — the selection reads as a
 * single moving piece of state rather than a set of independent circles.
 *
 * The pill's position is measured from the DOM (offsetLeft/Top/Width/Height
 * of the active button) rather than computed from index × width, because the
 * options wrap onto a second line at narrow card widths and have unequal
 * label lengths — only a measured rect handles both.
 */
export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<Rect | null>(null);

  const measure = () => {
    const container = containerRef.current;
    if (!container) return;
    const active = container.querySelector<HTMLElement>(`[data-value="${CSS.escape(value)}"]`);
    if (!active) return;
    setPill({
      left: active.offsetLeft,
      top: active.offsetTop,
      width: active.offsetWidth,
      height: active.offsetHeight,
    });
  };

  // Synchronous so the pill lands in place before paint on the initial
  // render and on every selection change — an effect here would flash the
  // pill in a beat late.
  useLayoutEffect(measure, [value, options]);

  // A separate pass for layout changes that don't change `value` — the card
  // expanding, a sidebar toggle, the window resizing.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(measure);
    ro.observe(container);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={containerRef}
      role="radiogroup"
      className={`relative flex flex-wrap gap-1 rounded-lg border bg-muted/30 p-1 ${className ?? ""}`}
    >
      {pill && (
        <span
          aria-hidden
          className="absolute rounded-md bg-primary shadow-sm transition-[left,top,width,height] duration-300 ease-out motion-reduce:transition-none"
          style={{ left: pill.left, top: pill.top, width: pill.width, height: pill.height }}
        />
      )}
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            data-value={opt.value}
            onClick={() => onChange(opt.value)}
            className={`relative z-10 cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-200 ${
              active ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
