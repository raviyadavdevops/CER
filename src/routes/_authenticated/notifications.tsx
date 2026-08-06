import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";

export const Route = createFileRoute("/_authenticated/notifications")({
  component: ObjectionsPage,
});

interface ObjectionRow {
  id: string;
  milestone: string;
  verifier_comment: string | null;
  verification_status: string;
  verified_at: string | null;
  created_at: string;
  project_id: string;
  projects: { project_code: string; title: string } | null;
}

function ObjectionsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["objections"],
    queryFn: async () => {
      const { data } = await supabase
        .from("progress_updates")
        .select(
          "id, milestone, verifier_comment, verification_status, verified_at, created_at, project_id, projects(project_code, title)",
        )
        .in("verification_status", ["rejected", "info_requested"])
        .order("verified_at", { ascending: false, nullsFirst: false });
      return (data ?? []) as unknown as ObjectionRow[];
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <AlertTriangle className="h-6 w-6" />
          Objections Raised
        </h1>
        <p className="text-sm text-muted-foreground">
          Progress updates that were objected to or had more information requested.
        </p>
      </div>
      {isLoading ? (
        "Loading…"
      ) : (
        <div className="space-y-2">
          {(data ?? []).map((o) => (
            <Card key={o.id} className="flex items-start justify-between gap-4 p-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={o.verification_status === "rejected" ? "destructive" : "secondary"}
                  >
                    {o.verification_status === "rejected" ? "Objection" : "Information requested"}
                  </Badge>
                  <span className="text-sm font-medium">{o.projects?.title ?? "Project"}</span>
                  <span className="font-mono text-xs text-muted-foreground">
                    {o.projects?.project_code}
                  </span>
                </div>
                <div className="mt-1 text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">{o.milestone}</span>
                  {o.verifier_comment ? ` — ${o.verifier_comment}` : ""}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {new Date(o.verified_at ?? o.created_at).toLocaleString("en-IN")}
                </div>
              </div>
              {o.projects?.project_code && (
                <Button variant="link" size="sm" asChild>
                  <Link to="/projects/$code" params={{ code: o.projects.project_code }}>
                    View
                  </Link>
                </Button>
              )}
            </Card>
          ))}
          {(data ?? []).length === 0 && (
            <div className="rounded-lg border border-dashed p-12 text-center text-sm text-muted-foreground">
              No objections raised.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
