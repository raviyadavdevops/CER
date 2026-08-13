import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/use-auth";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw redirect({ to: "/auth" });

    // Gate: only approved users with an assigned role may enter the portal.
    // Everyone else (pending / rejected / no role yet) goes to the waiting page.
    const uid = data.session.user.id;
    const [{ data: profile }, { data: roles }] = await Promise.all([
      supabase.from("profiles").select("status").eq("id", uid).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", uid),
    ]);
    const approved = profile?.status === "approved";
    const hasRole = (roles?.length ?? 0) > 0;
    if (!approved || !hasRole) throw redirect({ to: "/pending" });
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const { signOut } = useAuth();

  return (
    <SidebarProvider>
      {/* min-w-0 on the column so wide content (tables, the district map) is
          constrained by the remaining space rather than pushing the page
          wider — without it the sticky header would scroll sideways too. */}
      <div className="flex min-h-screen w-full bg-muted/20">
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/95 px-4 backdrop-blur">
            {/* The trigger lives here rather than inside the sidebar: below
                md the sidebar is an off-canvas sheet, so a trigger placed
                within it would be unreachable once closed. */}
            <SidebarTrigger className="hover:bg-primary/10 hover:text-primary" />
            <div className="text-sm font-semibold">CER Portal</div>
            <Button
              variant="ghost"
              size="sm"
              onClick={signOut}
              className="ml-auto gap-2 text-muted-foreground hover:bg-primary/10 hover:text-primary"
            >
              <LogOut className="h-4 w-4 text-muted-foreground" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </header>
          <main className="min-w-0 flex-1 p-6">
            <Outlet />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
