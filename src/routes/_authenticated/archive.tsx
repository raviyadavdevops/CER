import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatINR } from "@/lib/haryana";
import { Archive } from "lucide-react";

export const Route = createFileRoute("/_authenticated/archive")({
  component: ArchivePage,
});

function ArchivePage() {
  const { data, isLoading } = useQuery({
    queryKey: ["projects", "archived"],
    queryFn: async () => {
      const { data } = await supabase
        .from("projects")
        .select("*")
        .eq("project_status", "archived")
        .order("archived_at", { ascending: false });
      return data ?? [];
    },
  });
  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Archive className="h-6 w-6" />
          Project Reassignment
        </h1>
        <p className="text-sm text-muted-foreground">
          Reassigned projects — permanent, searchable record.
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
                <div className="mt-3 text-xs text-muted-foreground">
                  Allocated: {formatINR(p.allocated_budget)}
                </div>
                {p.archived_at && (
                  <div className="text-xs text-muted-foreground">
                    Archived: {new Date(p.archived_at).toLocaleDateString("en-IN")}
                  </div>
                )}
              </Card>
            </Link>
          ))}
          {(data ?? []).length === 0 && (
            <div className="col-span-full rounded-lg border border-dashed p-12 text-center text-sm text-muted-foreground">
              No reassigned projects yet.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
