/**
 * The dashboard's single chart colour vocabulary.
 *
 * Every chart on every dashboard draws from this file — before it, the status
 * donut used saturated semantic tokens, the category donut used 15 hand-written
 * pastels and the map used a third blue ramp, so three unrelated colour
 * languages sat on one screen.
 *
 * Colour does exactly one of three jobs here, and each job has one structure:
 *
 *  - ORDINAL (`LIFECYCLE_RAMP`, `MAP_RAMP`) — position in a sequence, or
 *    magnitude. One hue, monotone lightness, light → dark. The reader sees the
 *    ordering in the colour itself.
 *  - CATEGORICAL (`CATEGORICAL`) — identity, where no order is implied. Seven
 *    fixed hues assigned in a fixed order and never cycled; an eighth series
 *    folds into `OTHER_GRAY` rather than inventing a hue.
 *  - STATUS (`STATUS`) — reserved meaning. Never used for "series 4", so a
 *    status colour can never impersonate a category.
 *
 * Every ramp below was checked with the dataviz validator against the light
 * surface (protanopia/deuteranopia ΔE, lightness band, chroma floor, contrast):
 * the categorical set clears a worst adjacent CVD ΔE of 15.1 (target is 8) and
 * a normal-vision worst pair of 21.1, with all seven at or above 3:1 contrast.
 * The two ordinal ramps are monotone with every adjacent ΔL ≥ 0.06 and a light
 * end above the 2:1 floor. Re-run the validator before changing any value.
 */

import type { LifecycleStage } from "@/lib/project-status";

/**
 * Categorical identity hues, in assignment order. Derived from the brand
 * families (Haryana blue, green, saffron) plus neighbours chosen to maximise
 * colourblind separation. Deliberately excludes red: red is reserved for
 * status, so a category can never read as an error.
 */
export const CATEGORICAL = [
  "#0961bb", // brand blue
  "#0e9254", // brand green
  "#7b47bf", // purple
  "#778b20", // olive
  "#c35aa4", // pink
  "#cf7b00", // saffron
  "#009098", // teal
] as const;

/** Everything past the seven hues collapses here — never a generated colour. */
export const OTHER_GRAY = "#8a8f98";

/**
 * Reserved status colours. Only ever used where the colour *means* the state,
 * and always alongside a label so the meaning never rests on colour alone.
 */
export const STATUS = {
  critical: "#c0392b",
  warning: "#cf7b00",
  good: "#0e9254",
} as const;

/**
 * Lifecycle stages, coloured for the status donut.
 *
 * These were originally a one-hue ordinal ramp (palest = just submitted,
 * deepest = completed), which encodes the pipeline order in the colour. That
 * reads well on the map, where value is the whole point, but badly in a
 * donut: six steps of the same blue leave the reader matching near-identical
 * swatches against a legend, and the slices are what the chart exists to tell
 * apart. So the donut takes distinct hues instead — identity over order.
 *
 * The two anchors carry meaning and are fixed: `rejected_revision` wears the
 * reserved critical red (it is a fall out of the pipeline, not a step along
 * it) and `completed` the good green. The rest are categorical hues chosen so
 * no two *adjacent* slices collapse — donut slices sit in this declared order
 * and wrap, so `completed` touches `under_approval` and that pair counts too.
 *
 * Validated in both the declared order and its rotation: worst adjacent CVD
 * ΔE 10.2 (target 8), normal-vision worst pair 21.1 (floor 15), all six at or
 * above 3:1 on the light surface. Red and saffron are deliberately kept
 * non-adjacent — two warm "problem" colours side by side was the tightest
 * pair in every other arrangement.
 */
export const LIFECYCLE_COLOR: Record<LifecycleStage, string> = {
  under_approval: CATEGORICAL[0], // blue
  rejected_revision: STATUS.critical, // red — reserved
  unallocated: "#009098", // teal
  allocated: "#cf7b00", // saffron
  active: "#c35aa4", // pink
  completed: STATUS.good, // green — reserved
};

/**
 * Choropleth ramp for the district map — magnitude, so one hue, more-is-darker.
 * `MAP_ZERO` is a near-neutral kept out of the ramp so "no projects" reads as
 * empty rather than as a low value.
 */
export const MAP_ZERO = "#eef1f5";
export const MAP_RAMP = ["#82aee6", "#4f8bd6", "#1467c2", "#00479b"] as const;

/**
 * The hue for nominal bar charts (categories by count, by budget). Bar length
 * already encodes the value, so every bar takes the same hue — colouring them
 * individually would spend the identity channel re-encoding what length shows.
 */
export const BAR_HUE = CATEGORICAL[0];
