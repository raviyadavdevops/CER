import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SegmentedTabs } from "@/components/dashboard/segmented-tabs";
import { relativeTime } from "@/lib/dashboard-metrics";
import { summariseObjection, type ObjectionRow, type ObjectionSummary } from "@/lib/objections";
import { AlertTriangle, ArrowRight, CircleHelp, Inbox, MessageSquare, Reply } from "lucide-react";

export const Route = createFileRoute("/_authenticated/notifications")({
  component: ObjectionsPage,
});

type Filter = "answered" | "waiting" | "all";

function ObjectionsPage() {
  // Null until the officer picks: the landing tab depends on data that hasn't
  // loaded yet. Defaulting to "answered" outright would show an empty page
  // whenever nothing has been replied to, hiding the objections that do exist.
  const [picked, setPicked] = useState<Filter | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["objections"],
    queryFn: async () => {
      const { data } = await supabase
        .from("progress_updates")
        .select(
          "id, milestone, description, progress_percent, verifier_comment, verification_status, verified_at, business_response, business_responded_at, review_thread, created_at, project_id, projects(project_code, title)",
        )
        .in("verification_status", ["rejected", "info_requested"])
        .order("verified_at", { ascending: false, nullsFirst: false });
      return (data ?? []) as unknown as ObjectionRow[];
    },
  });

  const rows = (data ?? []).map((o) => ({ o, s: summariseObjection(o) }));
  const answered = rows.filter((r) => r.s.answered);
  const waiting = rows.filter((r) => !r.s.answered);

  const filter: Filter = picked ?? (answered.length > 0 ? "answered" : "all");

  const shown = (filter === "answered" ? answered : filter === "waiting" ? waiting : rows)
    .slice()
    .sort((a, b) => new Date(b.s.lastAt).getTime() - new Date(a.s.lastAt).getTime());

  const options: { value: Filter; label: string }[] = [
    { value: "answered", label: `Replied — needs review (${answered.length})` },
    { value: "waiting", label: `Awaiting proponent (${waiting.length})` },
    { value: "all", label: `All (${rows.length})` },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <AlertTriangle className="h-6 w-6" />
          Objections Raised
        </h1>
        <p className="text-sm text-muted-foreground">
          Progress updates you objected to or asked more about. Replies land here — the ones a
          proponent has answered since you wrote are listed first.
        </p>
      </div>

      {answered.length > 0 && filter !== "answered" && (
        <button
          type="button"
          onClick={() => setPicked("answered")}
          className="flex w-full items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-left text-sm transition hover:bg-primary/10"
        >
          <Reply className="h-4 w-4 shrink-0 text-primary" />
          <span>
            <span className="font-semibold text-primary">{answered.length}</span>{" "}
            {answered.length === 1 ? "objection has" : "objections have"} a new reply waiting on
            you.
          </span>
          <ArrowRight className="ml-auto h-4 w-4 shrink-0 text-primary" />
        </button>
      )}

      <SegmentedTabs options={options} value={filter} onChange={setPicked} />

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      ) : shown.length === 0 ? (
        <div className="rounded-lg border border-dashed p-12 text-center">
          <Inbox className="mx-auto h-8 w-8 text-muted-foreground/50" />
          <p className="mt-3 text-sm text-muted-foreground">
            {filter === "answered"
              ? "No new replies to review."
              : filter === "waiting"
                ? "Nothing is waiting on a proponent."
                : "No objections raised."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {shown.map(({ o, s }) => (
            <ObjectionCard key={o.id} o={o} s={s} />
          ))}
        </div>
      )}
    </div>
  );
}

function Message({
  tone,
  icon: Icon,
  heading,
  author,
  at,
  text,
}: {
  tone: "gov" | "biz";
  icon: typeof MessageSquare;
  heading: string;
  author: string | null;
  at: string | null;
  text: string | null;
}) {
  if (!text) return null;
  return (
    <div className={`rounded-md p-3 ${tone === "gov" ? "bg-muted/60" : "bg-primary/5"}`}>
      <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        <span className="font-semibold text-foreground">{heading}</span>
        {author && <span>· {author}</span>}
        {at && <span>· {relativeTime(at)}</span>}
      </div>
      <p className="line-clamp-3 text-sm text-foreground">{text}</p>
    </div>
  );
}

/**
 * One objection, self-contained: the ask and the reply are both on the card,
 * so the officer decides whether to open the project instead of opening it to
 * find out.
 */
function ObjectionCard({ o, s }: { o: ObjectionRow; s: ObjectionSummary }) {
  const isObjection = o.verification_status === "rejected";
  return (
    <Card
      className={`overflow-hidden border-l-4 p-4 ${
        s.answered ? "border-l-primary bg-primary/[0.03]" : "border-l-transparent"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {/* Quiet type + a colour bar rather than filled pills. Three solid
              badges per row turned the list into a wall of colour, which is
              the opposite of a triage view: nothing stood out because
              everything did. The only loud signal left is the dot marking a
              card that needs the officer, and the accent stripe beside it. */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {s.answered && (
              <span
                className="h-2 w-2 shrink-0 rounded-full bg-primary"
                aria-label="New reply"
                title="New reply"
              />
            )}
            <span className="truncate text-sm font-semibold">{o.projects?.title ?? "Project"}</span>
            <span className="font-mono text-xs text-muted-foreground">
              {o.projects?.project_code}
            </span>
            <span
              className={`text-xs font-medium ${
                isObjection ? "text-destructive" : "text-muted-foreground"
              }`}
            >
              · {isObjection ? "Objection raised" : "Information requested"}
            </span>
            {s.answered && <span className="text-xs font-medium text-primary">· New reply</span>}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            <span className="font-medium text-foreground/80">{o.milestone}</span>
            {o.progress_percent != null && ` · ${o.progress_percent}% progress`}
            {` · raised ${relativeTime(s.askedAt)}`}
          </div>
        </div>
        {o.projects?.project_code && (
          <Button size="sm" variant={s.answered ? "default" : "outline"} asChild>
            <Link to="/projects/$code" params={{ code: o.projects.project_code }}>
              {s.answered ? "Review reply" : "Open"}
            </Link>
          </Button>
        )}
      </div>

      <div className="mt-3 space-y-2">
        <Message
          tone="gov"
          icon={isObjection ? AlertTriangle : CircleHelp}
          heading={isObjection ? "You objected" : "You asked"}
          author={s.askedBy}
          at={s.askedAt}
          text={s.askedText}
        />
        {s.repliedText ? (
          <Message
            tone="biz"
            icon={Reply}
            heading={s.answered ? "Proponent replied" : "Earlier reply"}
            author={s.repliedBy}
            at={s.repliedAt}
            text={s.repliedText}
          />
        ) : (
          <p className="px-1 text-xs italic text-muted-foreground">
            No reply from the proponent yet.
          </p>
        )}
      </div>
    </Card>
  );
}
