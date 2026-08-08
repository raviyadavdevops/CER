import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Bell, Check } from "lucide-react";

interface NotifRow {
  id: string;
  message: string;
  read: boolean;
  created_at: string;
  project_id: string | null;
  projects: { project_code: string } | null;
}

export function NotificationsBell() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["notifications-feed"],
    queryFn: async () => {
      const { data } = await supabase
        .from("notifications")
        .select("id, message, read, created_at, project_id, projects(project_code)")
        .order("created_at", { ascending: false })
        .limit(30);
      return (data ?? []) as unknown as NotifRow[];
    },
    refetchInterval: 30000,
  });
  const items = data ?? [];
  const unread = items.filter((n) => !n.read).length;

  const invalidateNotifs = () => {
    qc.invalidateQueries({ queryKey: ["notifications-feed"] });
    // Keep the per-project tile badges in sync (same rows).
    qc.invalidateQueries({ queryKey: ["notifications", "unread-by-project"] });
  };
  const markRead = async (id: string) => {
    await supabase.from("notifications").update({ read: true }).eq("id", id);
    invalidateNotifs();
  };
  const markAll = async () => {
    await supabase.from("notifications").update({ read: true }).eq("read", false);
    invalidateNotifs();
  };

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-5 w-5" />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
          <span className="sr-only">Notifications</span>
        </Button>
      </SheetTrigger>
      <SheetContent className="flex w-full flex-col sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="flex items-center justify-between gap-2">
            <span>Notifications</span>
            {unread > 0 && (
              <Button variant="ghost" size="sm" onClick={markAll} className="mr-4 gap-1">
                <Check className="h-4 w-4" /> Mark all read
              </Button>
            )}
          </SheetTitle>
        </SheetHeader>
        <div className="mt-4 flex-1 space-y-2 overflow-y-auto pr-1">
          {items.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">You're all caught up.</p>
          ) : (
            items.map((n) => {
              const code = n.projects?.project_code;
              const body = (
                <div
                  className={`rounded-md border p-3 text-sm ${
                    !n.read ? "border-primary/40 bg-primary/5" : ""
                  }`}
                >
                  <div className={!n.read ? "font-medium" : ""}>{n.message}</div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {new Date(n.created_at).toLocaleString("en-IN")}
                  </div>
                </div>
              );
              return code ? (
                <SheetClose asChild key={n.id}>
                  <Link
                    to="/projects/$code"
                    params={{ code }}
                    onClick={() => !n.read && markRead(n.id)}
                  >
                    {body}
                  </Link>
                </SheetClose>
              ) : (
                <button
                  key={n.id}
                  className="block w-full text-left"
                  onClick={() => !n.read && markRead(n.id)}
                >
                  {body}
                </button>
              );
            })
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
