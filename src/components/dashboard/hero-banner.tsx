import type { ComponentType, ReactNode } from "react";

/**
 * Full-width welcome banner: title/subtitle on the left, the provided
 * skyline/turbine illustration filling the right side and fading in from
 * the left so it reads as one continuous panel rather than a pasted image.
 */
export function HeroBanner({
  icon: Icon,
  title,
  subtitle,
  userName,
  children,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
  subtitle: ReactNode;
  /** Shown as a highlighted "Welcome, <name>" pill under the subtitle. */
  userName?: string | null;
  children?: ReactNode;
}) {
  return (
    <div className="relative min-h-[150px] overflow-hidden rounded-2xl border bg-gradient-to-br from-primary/10 via-card to-secondary/10">
      <img
        src="/dashboard%20illustration.png"
        alt=""
        aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-bottom"
      />
      <div className="relative z-10 flex h-full flex-col justify-center gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <Icon className="h-6 w-6 text-primary" />
            {title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
          {/* Pulled out of the subtitle sentence and given its own highlight: run
              inline it read as more trailing metadata, which is the opposite
              of a greeting's job. */}
          {userName && (
            <p className="mt-3 text-sm">
              <span className="text-muted-foreground">Welcome, </span>
              <span className="font-bold text-foreground">{userName}</span>
            </p>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}
