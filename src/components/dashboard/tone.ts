/**
 * Shared tone semantics for the dashboard.
 *
 * One rule, applied everywhere: a lifecycle stage is never an alarm colour —
 * being "under approval" is not a problem. Only genuine backlog, SLA breach
 * and objections earn `warning`/`destructive`.
 *
 * `success` and `warning` map to the --success/--warning tokens defined in
 * styles.css and wired into Tailwind's @theme block.
 */
export type Tone = "default" | "secondary" | "success" | "warning" | "destructive" | "accent";

const TONE_CLASSES: Record<Tone, string> = {
  default: "bg-primary/10 text-primary",
  secondary: "bg-secondary/10 text-secondary",
  success: "bg-success/10 text-success",
  warning: "bg-warning/15 text-warning-foreground",
  destructive: "bg-destructive/10 text-destructive",
  accent: "bg-accent/20 text-accent-foreground",
};

/** Background + foreground classes for a tone's icon chip. */
export function toneClasses(tone: Tone = "default"): string {
  return TONE_CLASSES[tone] ?? TONE_CLASSES.default;
}

const TONE_TEXT: Record<Tone, string> = {
  default: "text-primary",
  secondary: "text-secondary",
  success: "text-success",
  warning: "text-warning-foreground",
  destructive: "text-destructive",
  accent: "text-accent-foreground",
};

/** Foreground-only class, for text that carries the tone without a chip. */
export function toneText(tone: Tone = "default"): string {
  return TONE_TEXT[tone] ?? TONE_TEXT.default;
}
