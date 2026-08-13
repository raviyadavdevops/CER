import { Link, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  LayoutDashboard,
  FolderKanban,
  Archive,
  Bell,
  Leaf,
  Plus,
  ClipboardCheck,
  ShieldCheck,
  Users,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  useSidebar,
} from "@/components/ui/sidebar";
import { useAuth } from "@/lib/use-auth";
import { supabase } from "@/integrations/supabase/client";

export function AppSidebar() {
  const { role, isAdmin, departmentName } = useAuth();
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const currentPath = useRouterState({ select: (r) => r.location.pathname });
  const isActive = (p: string) => currentPath === p || currentPath.startsWith(p + "/");

  const isDept = role === "department";

  // Unread count for the Objections badge. `head: true` fetches only the
  // count, never the rows — this runs on every screen, so it stays cheap.
  const { data: unread = 0 } = useQuery({
    queryKey: ["notifications", "unread-count"],
    queryFn: async () => {
      const { count } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("read", false);
      return count ?? 0;
    },
    refetchInterval: 30000,
  });

  const items = [
    { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
    { title: "Projects", url: "/projects", icon: FolderKanban },
    ...(isDept ? [{ title: "Review Queue", url: "/review-queue", icon: ClipboardCheck }] : []),
    ...(!isDept ? [{ title: "Project Reassignment", url: "/archive", icon: Archive }] : []),
    { title: "Objections Raised", url: "/notifications", icon: Bell, badge: unread },
  ];

  const subtitle = isDept ? (departmentName ?? "DEPARTMENT") : "PORTAL";

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        {/* The brand mark stays visible in both states — collapsed, it is the
            only thing identifying the rail. The collapse toggle lives in the
            top bar instead, since below md this whole sidebar is an
            off-canvas sheet and a toggle inside it would be unreachable. */}
        <div className={`flex items-center gap-2 p-2 ${collapsed ? "justify-center" : ""}`}>
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Leaf className="h-4 w-4" />
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">Haryana CER</div>
              <div className="truncate text-[10px] uppercase tracking-wide text-muted-foreground">
                {subtitle}
              </div>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Portal</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((it) => (
                <SidebarMenuItem key={it.url}>
                  <SidebarMenuButton asChild isActive={isActive(it.url)}>
                    <Link to={it.url} className="flex items-center gap-2">
                      <span className="relative flex-shrink-0">
                        <it.icon className="h-4 w-4" />
                        {/* Collapsed, the label is gone, so the count has
                            nowhere to sit — it becomes a dot on the icon. */}
                        {collapsed && !!it.badge && (
                          <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-destructive ring-2 ring-sidebar" />
                        )}
                      </span>
                      {!collapsed && (
                        <>
                          <span className="flex-1 truncate">{it.title}</span>
                          {!!it.badge && (
                            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-[10px] font-semibold text-destructive-foreground">
                              {it.badge > 9 ? "9+" : it.badge}
                            </span>
                          )}
                        </>
                      )}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {role === "government" && (
          <SidebarGroup>
            <SidebarGroupLabel>Actions</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={isActive("/projects/new")}>
                    <Link to="/projects/new" className="flex items-center gap-2">
                      <Plus className="h-4 w-4" />
                      {!collapsed && <span>New Project</span>}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {isAdmin && (
          <SidebarGroup>
            <SidebarGroupLabel>Administration</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={currentPath === "/admin"}>
                    <Link to="/admin" className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4" />
                      {!collapsed && <span>Access Requests</span>}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={isActive("/admin/users")}>
                    <Link to="/admin/users" className="flex items-center gap-2">
                      <Users className="h-4 w-4" />
                      {!collapsed && <span>User Management</span>}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>
    </Sidebar>
  );
}
