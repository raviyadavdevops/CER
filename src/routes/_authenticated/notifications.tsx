import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Bell, CheckCheck } from "lucide-react";

export const Route = createFileRoute("/_authenticated/notifications")({
  component: NotificationsPage,
});

function NotificationsPage() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["notifications"],
    queryFn: async () => {
      const { data } = await supabase
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });
  const markRead = async (id: string) => {
    await supabase.from("notifications").update({ read: true }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["notifications"] });
  };
  const markAll = async () => {
    await supabase.from("notifications").update({ read: true }).eq("read", false);
    qc.invalidateQueries({ queryKey: ["notifications"] });
  };
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <Bell className="h-6 w-6" />
            Objections Raised
          </h1>
          <p className="text-sm text-muted-foreground">
            Detailed records of objections raised and resolution status.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={markAll}>
          <CheckCheck className="mr-1 h-4 w-4" />
          Mark all read
        </Button>
      </div>
      {isLoading ? (
        "Loading…"
      ) : (
        <div className="space-y-2">
          {(data ?? []).map((n) => (
            <Card
              key={n.id}
              className={`flex items-center justify-between p-4 ${!n.read ? "border-primary/40 bg-primary/5" : ""}`}
            >
              <div className="min-w-0">
                <div className="text-sm">{n.message}</div>
                <div className="text-xs text-muted-foreground">
                  {new Date(n.created_at).toLocaleString("en-IN")}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {n.project_id && (
                  <Button variant="link" size="sm" asChild>
                    <Link to="/projects">View</Link>
                  </Button>
                )}
                {!n.read && (
                  <Button variant="ghost" size="sm" onClick={() => markRead(n.id)}>
                    Mark read
                  </Button>
                )}
              </div>
            </Card>
          ))}
          {(data ?? []).length === 0 && (
            <div className="rounded-lg border border-dashed p-12 text-center text-sm text-muted-foreground">
              No objections raised yet.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
