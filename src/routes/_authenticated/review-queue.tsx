import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/use-auth";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { verificationLabel } from "@/lib/haryana";
import { ClipboardCheck, Clock } from "lucide-react";

export const Route = createFileRoute("/_authenticated/review-queue")({
  component: ReviewQueuePage,
});

type Row = {
  id: string;
  project_id: string;
  milestone: string;
  description: string;
  progress_percent: number;
  update_date: string;
  verification_status: string;
  review_deadline: string | null;
};

function ReviewQueuePage() {
  const { role } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ["dept-review-queue"],
    queryFn: async () => {
      const { data } = await supabase
        .from("progress_updates")
        .select(
          "id, project_id, milestone, description, progress_percent, update_date, verification_status, review_deadline",
        )
        .eq("verification_status", "pending")
        .order("review_deadline", { ascending: true });
      return (data ?? []) as Row[];
    },
  });

  const { data: projects } = useQuery({
    queryKey: ["dept-projects-lookup"],
    queryFn: async () => {
      const { data } = await supabase
        .from("projects")
        .select("id, project_code, title, district, category");
      return data ?? [];
    },
  });
  const projById = new Map((projects ?? []).map((p) => [p.id, p]));

  if (role !== "department") {
    return (
      <div className="text-sm text-muted-foreground">
        This page is only available to Department users.
      </div>
    );
  }

  const rows = data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <ClipboardCheck className="h-6 w-6" />
          Review Queue
        </h1>
        <p className="text-sm text-muted-foreground">
          Progress updates awaiting departmental review. Auto-approved after the review period
          unless an objection or information request is raised.
        </p>
      </div>

      {isLoading ? (
        "Loading…"
      ) : rows.length === 0 ? (
        <div className="rounded-lg border border-dashed p-12 text-center text-sm text-muted-foreground">
          Nothing to review right now.
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((r) => {
            const p = projById.get(r.project_id);
            const deadline = r.review_deadline ? new Date(r.review_deadline) : null;
            const overdue = deadline && deadline < new Date();
            return (
              <Card key={r.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge>{r.milestone}</Badge>
                      <span className="text-xs text-muted-foreground">
                        {new Date(r.update_date).toLocaleDateString("en-IN")}
                      </span>
                    </div>
                    <div className="mt-1 font-medium">{p?.title ?? "Project"}</div>
                    <div className="text-xs text-muted-foreground">
                      {p?.project_code} · {p?.district} · {p?.category}
                    </div>
                    <p className="mt-2 text-sm">{r.description || "—"}</p>
                    <div className="mt-1 text-xs text-muted-foreground">
                      Progress: {r.progress_percent}%
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <Badge variant="outline">{verificationLabel(r.verification_status)}</Badge>
                    {deadline && (
                      <div
                        className={`flex items-center gap-1 text-xs ${overdue ? "text-destructive" : "text-muted-foreground"}`}
                      >
                        <Clock className="h-3 w-3" />
                        Auto-approves {deadline.toLocaleDateString("en-IN")}
                      </div>
                    )}
                    {p && (
                      <Button size="sm" asChild>
                        <Link to="/projects/$code" params={{ code: p.project_code }}>
                          Open project
                        </Link>
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
