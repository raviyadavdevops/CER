import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatINR } from "@/lib/haryana";
import { Repeat } from "lucide-react";

export const Route = createFileRoute("/_authenticated/archive")({
  component: ReassignmentPage,
});

function ReassignmentPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["projects", "reassignment-requests"],
    queryFn: async () => {
      const { data } = await supabase
        .from("projects")
        .select("*")
        .not("reassignment_requested_at", "is", null)
        .order("reassignment_requested_at", { ascending: false });
      return data ?? [];
    },
  });
  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Repeat className="h-6 w-6" />
          Project Reassignment
        </h1>
        <p className="text-sm text-muted-foreground">
          Projects a business has requested to be reassigned. Open a project to reassign it.
        </p>
      </div>
      {isLoading ? (
        "Loading…"
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {(data ?? []).map((p) => (
            <Link key={p.id} to="/projects/$code" params={{ code: p.project_code }}>
              <Card className="p-5 transition hover:border-primary">
                <div className="font-mono text-xs text-muted-foreground">{p.project_code}</div>
                <h3 className="mt-1 font-semibold">{p.title}</h3>
                <div className="mt-2 flex flex-wrap gap-1">
                  <Badge>{p.category}</Badge>
                  <Badge variant="outline">{p.district}</Badge>
                </div>
                {p.reassignment_reason && (
                  <p className="mt-3 line-clamp-3 text-sm text-muted-foreground">
                    “{p.reassignment_reason}”
                  </p>
                )}
                <div className="mt-3 text-xs text-muted-foreground">
                  Allocated: {formatINR(p.allocated_budget)}
                </div>
                {p.reassignment_requested_at && (
                  <div className="text-xs text-muted-foreground">
                    Requested: {new Date(p.reassignment_requested_at).toLocaleDateString("en-IN")}
                  </div>
                )}
              </Card>
            </Link>
          ))}
          {(data ?? []).length === 0 && (
            <div className="col-span-full rounded-lg border border-dashed p-12 text-center text-sm text-muted-foreground">
              No reassignment requests.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
