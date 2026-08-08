import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { HARYANA_DISTRICTS, CER_CATEGORIES, formatINR, statusLabel } from "@/lib/haryana";
import { useAuth } from "@/lib/use-auth";
import { Plus, Search, MapPin, Bell } from "lucide-react";

type ProjectTab =
  | "approved"
  | "under"
  | "needs_revision"
  | "allocated"
  | "unallocated"
  | "active"
  | "completed"
  | "rejected"
  | "all";
const PROJECT_TABS: ProjectTab[] = [
  "approved",
  "under",
  "needs_revision",
  "allocated",
  "unallocated",
  "active",
  "completed",
  "rejected",
  "all",
];

export const Route = createFileRoute("/_authenticated/projects/")({
  // ?tab= lets tiles deep-link to a tab; ?district= / ?category= let the
  // dashboard charts deep-link to a filtered view.
  validateSearch: (
    s: Record<string, unknown>,
  ): { tab?: ProjectTab; district?: string; category?: string } => {
    const out: { tab?: ProjectTab; district?: string; category?: string } = {};
    if (PROJECT_TABS.includes(s.tab as ProjectTab)) out.tab = s.tab as ProjectTab;
    if (
      typeof s.district === "string" &&
      (HARYANA_DISTRICTS as readonly string[]).includes(s.district)
    )
      out.district = s.district;
    if (
      typeof s.category === "string" &&
      (CER_CATEGORIES as readonly string[]).includes(s.category)
    )
      out.category = s.category;
    return out;
  },
  component: ProjectsPage,
});

function ProjectsPage() {
  const { role } = useAuth();
  const navigate = useNavigate();
  const { tab, district: dParam, category: cParam } = Route.useSearch();
  const [q, setQ] = useState("");
  const [district, setDistrict] = useState<string>(dParam ?? "all");
  const [category, setCategory] = useState<string>(cParam ?? "all");

  const { data: projects, isLoading } = useQuery({
    queryKey: ["projects", "list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projects")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  // Unread notifications per project for the current user (RLS scopes rows to
  // them). Shown as a badge on each tile; reads from the SAME notifications
  // table as the header bell, so acting on either side stays in sync.
  const { data: unreadNotifs } = useQuery({
    queryKey: ["notifications", "unread-by-project"],
    queryFn: async () => {
      const { data } = await supabase.from("notifications").select("project_id").eq("read", false);
      return (data ?? []) as { project_id: string | null }[];
    },
    refetchInterval: 30000,
  });
  const unreadByProject = new Map<string, number>();
  for (const n of unreadNotifs ?? []) {
    if (n.project_id)
      unreadByProject.set(n.project_id, (unreadByProject.get(n.project_id) ?? 0) + 1);
  }

  const filtered = (projects ?? []).filter((p) => {
    if (district !== "all" && p.district !== district) return false;
    if (category !== "all" && p.category !== category) return false;
    if (
      q &&
      !`${p.title} ${p.project_code} ${p.description}`.toLowerCase().includes(q.toLowerCase())
    )
      return false;
    return true;
  });

  const approved = filtered.filter(
    (p) => p.approval_status === "approved" && p.project_status !== "archived",
  );
  const under = filtered.filter((p) => p.approval_status === "under_approval");
  const needsRevision = filtered.filter((p) => p.approval_status === "needs_revision");
  const rejected = filtered.filter((p) => p.approval_status === "rejected");
  // Allocated = a proponent is assigned and the project isn't completed/archived.
  const allocated = filtered.filter(
    (p) => p.assigned_business_id && p.project_status !== "archived",
  );
  // Unallocated = approved, no proponent yet, not completed/archived.
  const unallocated = filtered.filter(
    (p) =>
      p.approval_status === "approved" &&
      !p.assigned_business_id &&
      p.project_status !== "archived",
  );
  const active = filtered.filter((p) => p.project_status === "in_progress");
  const completed = filtered.filter((p) => p.project_status === "archived");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Project Repository</h1>
          <p className="text-sm text-muted-foreground">All CER projects across Haryana.</p>
        </div>
        {role === "government" && (
          <Button asChild>
            <Link to="/projects/new">
              <Plus className="mr-2 h-4 w-4" />
              New Project
            </Link>
          </Button>
        )}
      </div>

      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by title, ID, description…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={district} onValueChange={setDistrict}>
            <SelectTrigger>
              <SelectValue placeholder="District" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All districts</SelectItem>
              {HARYANA_DISTRICTS.map((d) => (
                <SelectItem key={d} value={d}>
                  {d}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger>
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {CER_CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </Card>

      <Tabs
        value={tab ?? "approved"}
        onValueChange={(v) =>
          navigate({ to: "/projects", search: { tab: v as ProjectTab }, replace: true })
        }
      >
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="approved">Approved ({approved.length})</TabsTrigger>
          <TabsTrigger value="under">Under Approval ({under.length})</TabsTrigger>
          <TabsTrigger value="needs_revision">Needs Revision ({needsRevision.length})</TabsTrigger>
          <TabsTrigger value="allocated">Allocated ({allocated.length})</TabsTrigger>
          <TabsTrigger value="unallocated">Unallocated ({unallocated.length})</TabsTrigger>
          <TabsTrigger value="active">Active ({active.length})</TabsTrigger>
          <TabsTrigger value="completed">Completed ({completed.length})</TabsTrigger>
          <TabsTrigger value="rejected">Rejected ({rejected.length})</TabsTrigger>
          <TabsTrigger value="all">All ({filtered.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="approved" className="mt-4">
          <Grid items={approved} loading={isLoading} unread={unreadByProject} />
        </TabsContent>
        <TabsContent value="under" className="mt-4">
          <Grid items={under} loading={isLoading} unread={unreadByProject} />
        </TabsContent>
        <TabsContent value="needs_revision" className="mt-4">
          <Grid items={needsRevision} loading={isLoading} unread={unreadByProject} />
        </TabsContent>
        <TabsContent value="allocated" className="mt-4">
          <Grid items={allocated} loading={isLoading} unread={unreadByProject} />
        </TabsContent>
        <TabsContent value="unallocated" className="mt-4">
          <Grid items={unallocated} loading={isLoading} unread={unreadByProject} />
        </TabsContent>
        <TabsContent value="active" className="mt-4">
          <Grid items={active} loading={isLoading} unread={unreadByProject} />
        </TabsContent>
        <TabsContent value="completed" className="mt-4">
          <Grid items={completed} loading={isLoading} unread={unreadByProject} />
        </TabsContent>
        <TabsContent value="rejected" className="mt-4">
          <Grid items={rejected} loading={isLoading} unread={unreadByProject} />
        </TabsContent>
        <TabsContent value="all" className="mt-4">
          <Grid items={filtered} loading={isLoading} unread={unreadByProject} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

type ProjectRow = {
  id: string;
  project_code: string;
  title: string;
  description: string;
  category: string;
  district: string;
  allocated_budget: number;
  approval_status: string;
  project_status: string;
  pending_department: string | null;
  assigned_business_id: string | null;
};

function Grid({
  items,
  loading,
  unread,
}: {
  items: ProjectRow[];
  loading: boolean;
  unread: Map<string, number>;
}) {
  if (loading) return <div className="text-sm text-muted-foreground">Loading…</div>;
  if (items.length === 0)
    return (
      <div className="rounded-lg border border-dashed p-12 text-center text-sm text-muted-foreground">
        No projects match.
      </div>
    );
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {items.map((p) => (
        <ProjectCard key={p.id} p={p} unread={unread.get(p.id) ?? 0} />
      ))}
    </div>
  );
}

function ProjectCard({ p, unread }: { p: ProjectRow; unread: number }) {
  const alloc = Number(p.allocated_budget ?? 0);
  return (
    <Link to="/projects/$code" params={{ code: p.project_code }}>
      <Card className="group h-full p-5 transition hover:border-primary hover:shadow-md">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="font-mono text-xs text-muted-foreground">{p.project_code}</div>
            <h3 className="mt-1 line-clamp-2 font-semibold group-hover:text-primary">{p.title}</h3>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            {unread > 0 && (
              <span
                className="flex items-center gap-1 rounded-full bg-destructive px-1.5 py-0.5 text-[10px] font-semibold text-destructive-foreground"
                title={`${unread} new notification${unread > 1 ? "s" : ""}`}
              >
                <Bell className="h-3 w-3" />
                {unread > 9 ? "9+" : unread}
              </span>
            )}
            <StatusChip status={p.approval_status} />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Badge variant="secondary">{p.category}</Badge>
          <Badge variant="outline" className="gap-1">
            <MapPin className="h-3 w-3" />
            {p.district}
          </Badge>
        </div>
        <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{p.description || "—"}</p>
        <div className="mt-4">
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">Allocated CER Budget</span>
            <span className="font-medium">{formatINR(alloc)}</span>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Status</span>
          <span className="font-medium">{statusLabel(p.project_status)}</span>
        </div>
      </Card>
    </Link>
  );
}

function StatusChip({ status }: { status: string }) {
  const cls =
    status === "approved"
      ? "bg-secondary/15 text-secondary border-secondary/30"
      : status === "under_approval" || status === "needs_revision"
        ? "bg-accent/25 text-accent-foreground border-accent/50"
        : "bg-destructive/10 text-destructive border-destructive/30";
  return (
    <Badge variant="outline" className={cls}>
      {statusLabel(status)}
    </Badge>
  );
}
