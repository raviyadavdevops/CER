import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/use-auth";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatINR, statusLabel } from "@/lib/haryana";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip as UITooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
  Sector,
  type TooltipProps,
} from "recharts";
type PieActiveShapeProps = {
  cx: number;
  cy: number;
  innerRadius: number;
  outerRadius: number;
  startAngle: number;
  endAngle: number;
  fill: string;
};
import { CER_CATEGORIES, type CerCategory } from "@/lib/haryana";

const CATEGORY_COLORS: Record<string, string> = {
  "Drinking Water": "hsl(200, 75%, 50%)",
  Sanitation: "hsl(180, 55%, 40%)",
  Education: "hsl(45, 90%, 55%)",
  Healthcare: "hsl(0, 70%, 55%)",
  "Environment & Plantation": "hsl(140, 55%, 42%)",
  "Skill Development": "hsl(25, 80%, 55%)",
  "Rural Infrastructure": "hsl(220, 45%, 50%)",
  "Renewable Energy": "hsl(55, 85%, 50%)",
  "Community Buildings": "hsl(15, 55%, 45%)",
  "Women Empowerment": "hsl(320, 60%, 55%)",
  "Livelihood Development": "hsl(280, 50%, 55%)",
  "Waste Management": "hsl(90, 50%, 45%)",
  "Biodiversity Conservation": "hsl(160, 60%, 40%)",
  "Sports Infrastructure": "hsl(240, 55%, 55%)",
  "Digital Infrastructure": "hsl(260, 60%, 50%)",
};
const categoryColor = (name: string) => CATEGORY_COLORS[name] ?? "hsl(220, 15%, 55%)";
import {
  FolderKanban,
  Clock,
  CheckCircle2,
  Archive,
  IndianRupee,
  ShieldCheck,
  ClipboardCheck,
  AlertTriangle,
  Calendar,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: DashboardPage,
});

function DashboardPage() {
  const { role, fullName, loading } = useAuth();
  if (loading) return <Skeleton className="h-40 w-full" />;
  if (role === "department") return <DeptDashboard />;
  return role === "government" ? (
    <GovDashboard name={fullName ?? ""} />
  ) : (
    <BizDashboard name={fullName ?? ""} />
  );
}

function GovDashboard({ name }: { name: string }) {
  const { data: projects, isLoading } = useQuery({
    queryKey: ["projects", "all"],
    queryFn: async () => {
      const { data, error } = await supabase.from("projects").select("*");
      if (error) throw error;
      return data ?? [];
    },
  });
  const { data: updates } = useQuery({
    queryKey: ["updates", "status"],
    queryFn: async () => {
      const { data } = await supabase.from("progress_updates").select("verification_status");
      return data ?? [];
    },
  });

  const p = projects ?? [];
  const u = updates ?? [];
  const stat = {
    total: p.length,
    under: p.filter((x) => x.approval_status === "under_approval").length,
    approved: p.filter((x) => x.approval_status === "approved").length,
    assigned: p.filter((x) => x.project_status === "assigned").length,
    // Work in progress.
    active: p.filter((x) => x.project_status === "in_progress").length,
    // Finished (completed projects auto-archive, so count both).
    completed: p.filter((x) => ["completed", "archived"].includes(x.project_status)).length,
    // Objections = progress updates that were rejected.
    objections: u.filter((x) => x.verification_status === "rejected").length,
    reassignRequests: p.filter((x) => x.reassignment_requested_at).length,
    pendingVer: u.filter((x) => x.verification_status === "pending").length,
  };

  // Budgets (all figures use the Allocated CER Budget of each project):
  //  - total      = every project's allocated budget
  //  - allocated  = allocated budget of projects assigned to a proponent
  //  - unallocated = the rest (total − allocated)
  const totalCerBudget = p.reduce((s, x) => s + Number(x.allocated_budget ?? 0), 0);
  const budgetAllocated = p
    .filter((x) => x.assigned_business_id)
    .reduce((s, x) => s + Number(x.allocated_budget ?? 0), 0);
  const budgetUnallocated = totalCerBudget - budgetAllocated;

  // District rows: { district, total, [category]: count }
  const districtMap = new Map<string, Record<string, number>>();
  for (const x of p) {
    const row = districtMap.get(x.district) ?? {};
    row[x.category] = (row[x.category] ?? 0) + 1;
    districtMap.set(x.district, row);
  }
  const activeCategories = CER_CATEGORIES.filter((c) =>
    p.some((x) => x.category === c),
  ) as string[];
  const byDistrict = Array.from(districtMap.entries())
    .map(([district, counts]) => {
      const total = Object.values(counts).reduce((s, n) => s + n, 0);
      return { district, total, ...counts } as Record<string, number | string> & {
        district: string;
        total: number;
      };
    })
    .sort((a, b) => b.total - a.total)
    .slice(0, 12);

  const totalProjects = p.length;
  const byCategory = Object.entries(
    p.reduce<Record<string, number>>((acc, x) => {
      acc[x.category] = (acc[x.category] ?? 0) + 1;
      return acc;
    }, {}),
  ).map(([name, value]) => {
    const districts = new Set(p.filter((x) => x.category === name).map((x) => x.district));
    return { name, value, districts: districts.size };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">SEAC Dashboard</h1>
        <p className="text-sm text-muted-foreground">Welcome. State-wide CER project overview.</p>
      </div>

      {isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Tile
              icon={FolderKanban}
              label="Under Approval"
              value={stat.under}
              hint="Projects awaiting SEAC approval."
              to="/projects"
              search={{ tab: "under" }}
            />
            <Tile
              icon={Clock}
              label="Approved Projects"
              value={stat.approved}
              hint="Projects approved by SEAC."
              to="/projects"
              search={{ tab: "approved" }}
            />
            <Tile
              icon={CheckCircle2}
              label="Allocated to Proponent"
              value={stat.assigned}
              tone="secondary"
              hint="Approved projects assigned to a business proponent."
              to="/projects"
              search={{ tab: "approved" }}
            />
            <Tile
              icon={FolderKanban}
              label="Unallocated Projects"
              value={stat.approved - stat.assigned}
              hint="Approved projects not yet assigned to a proponent."
              to="/projects"
              search={{ tab: "approved" }}
            />
            <Tile
              icon={ShieldCheck}
              label="Active Projects"
              value={stat.active}
              tone="warning"
              hint="Projects with work currently in progress."
              to="/projects"
              search={{ tab: "all" }}
            />
            <Tile
              icon={CheckCircle2}
              label="Objections Raised"
              value={stat.objections}
              tone="secondary"
              hint="Progress updates that were objected to."
              to="/notifications"
            />
            <Tile
              icon={Archive}
              label="Completed Projects"
              value={stat.completed}
              hint="Projects that have been completed and archived."
              to="/projects"
              search={{ tab: "completed" }}
            />
            <Tile
              icon={FolderKanban}
              label="Request for Reassignment"
              value={stat.reassignRequests}
              tone="warning"
              hint="Assigned projects a business has requested to reassign."
              to="/archive"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <BudgetTile label="Total CER Budget" value={totalCerBudget} />
            <BudgetTile label="Budget Allocated" value={budgetAllocated} tone="secondary" />
            <BudgetTile label="Unallocated Budget" value={budgetUnallocated} tone="accent" />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-6">
              <h3 className="font-semibold">Projects by district & category</h3>
              <p className="text-xs text-muted-foreground">
                Hover a segment for category details, or the bar for the district summary.
              </p>
              <div className="mt-4 h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byDistrict} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
                    <XAxis
                      dataKey="district"
                      fontSize={11}
                      angle={-30}
                      textAnchor="end"
                      height={70}
                      interval={0}
                    />
                    <YAxis fontSize={11} allowDecimals={false} />
                    <Tooltip
                      cursor={{ fill: "hsl(var(--muted) / 0.3)", opacity: 0.3 }}
                      content={<StackedDistrictTooltip totalProjects={totalProjects} />}
                    />
                    <Legend wrapperStyle={{ fontSize: 10 }} iconSize={10} />
                    {activeCategories.map((cat, i) => (
                      <Bar
                        key={cat}
                        dataKey={cat}
                        stackId="a"
                        fill={categoryColor(cat)}
                        radius={i === activeCategories.length - 1 ? [4, 4, 0, 0] : 0}
                        isAnimationActive
                        animationDuration={400}
                      />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card className="p-6">
              <h3 className="font-semibold">Projects by category</h3>
              <div className="mt-4 h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={byCategory}
                      dataKey="value"
                      nameKey="name"
                      outerRadius={95}
                      innerRadius={40}
                      paddingAngle={1}
                      labelLine={{ stroke: "hsl(var(--muted-foreground))", strokeWidth: 0.5 }}
                      label={({ name, percent }) =>
                        (percent ?? 0) >= 0.04 ? `${name} ${Math.round((percent ?? 0) * 100)}%` : ""
                      }
                      isAnimationActive
                      animationDuration={400}
                      activeShape={
                        ((props: PieActiveShapeProps) => {
                          const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill } =
                            props;
                          return (
                            <g>
                              <Sector
                                cx={cx}
                                cy={cy}
                                innerRadius={innerRadius}
                                outerRadius={(outerRadius ?? 0) + 8}
                                startAngle={startAngle}
                                endAngle={endAngle}
                                fill={fill}
                              />
                            </g>
                          );
                        }) as never
                      }
                    >
                      {byCategory.map((entry) => (
                        <Cell key={entry.name} fill={categoryColor(entry.name)} />
                      ))}
                    </Pie>
                    <Tooltip content={<CategoryPieTooltip totalProjects={totalProjects} />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

type StackedTooltipItem = {
  name: string;
  value: number;
  color: string;
  payload: Record<string, number | string>;
};
function StackedDistrictTooltip({
  active,
  payload,
  label,
  totalProjects,
}: TooltipProps<number, string> & { totalProjects: number }) {
  if (!active || !payload || payload.length === 0) return null;
  const items = payload as unknown as StackedTooltipItem[];
  const row = items[0].payload;
  const total = Number(row.total ?? 0);
  // Recharts sets a distinct tooltipPayload when hovering a single segment.
  // Detect single-segment hover: only one payload entry with matching stackId behavior isn't exposed,
  // so we key off Recharts' `dataKey` on the hovered bar by checking if only one item has a value.
  const nonZero = items.filter((i) => Number(i.value) > 0);
  const isSingle = items.length === 1 && nonZero.length === 1;

  if (isSingle) {
    const seg = items[0];
    const count = Number(seg.value);
    const pctDistrict = total > 0 ? Math.round((count / total) * 100) : 0;
    const pctTotal = totalProjects > 0 ? Math.round((count / totalProjects) * 100) : 0;
    return (
      <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
        <div className="font-semibold">{label}</div>
        <div className="mt-1 flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-sm" style={{ background: seg.color }} />
          <span>{seg.name}</span>
        </div>
        <div className="mt-1">
          Projects: <span className="font-medium">{count}</span>
        </div>
        <div>
          % of district: <span className="font-medium">{pctDistrict}%</span>
        </div>
        <div>
          % of total: <span className="font-medium">{pctTotal}%</span>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
      <div className="font-semibold">{label}</div>
      <div className="mt-0.5">
        Total Projects: <span className="font-medium">{total}</span>
      </div>
      <div className="mt-1.5 space-y-0.5">
        {nonZero
          .sort((a, b) => Number(b.value) - Number(a.value))
          .map((i) => (
            <div key={i.name} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-2">
                <span className="inline-block h-2 w-2 rounded-sm" style={{ background: i.color }} />
                {i.name}
              </span>
              <span className="font-medium">{Number(i.value)}</span>
            </div>
          ))}
      </div>
    </div>
  );
}

function CategoryPieTooltip({
  active,
  payload,
  totalProjects,
}: TooltipProps<number, string> & { totalProjects: number }) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0] as unknown as {
    name: string;
    value: number;
    payload: { name: string; value: number; districts: number };
  };
  const count = Number(item.value);
  const pct = totalProjects > 0 ? Math.round((count / totalProjects) * 100) : 0;
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
      <div className="font-semibold">{item.payload.name}</div>
      <div className="mt-1">
        Projects: <span className="font-medium">{count}</span>
      </div>
      <div>
        Percentage: <span className="font-medium">{pct}%</span>
      </div>
      <div>
        Districts Covered: <span className="font-medium">{item.payload.districts}</span>
      </div>
    </div>
  );
}

function BizDashboard({ name }: { name: string }) {
  const { data: business } = useQuery({
    queryKey: ["my-business"],
    queryFn: async () => {
      const { data } = await supabase.from("businesses").select("*").maybeSingle();
      return data;
    },
  });
  const { data: projects, isLoading } = useQuery({
    queryKey: ["projects", "assigned"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projects")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  const { data: updates } = useQuery({
    queryKey: ["updates", "mine"],
    queryFn: async () => {
      const { data } = await supabase.from("progress_updates").select("*");
      return data ?? [];
    },
  });

  const p = projects ?? [];
  const pending = updates?.filter((u) => u.verification_status === "pending").length ?? 0;
  const active = p.filter((x) => ["assigned", "in_progress"].includes(x.project_status)).length;
  const completed = p.filter((x) => ["completed", "archived"].includes(x.project_status)).length;
  const utilized = p.reduce((s, x) => s + Number(x.allocated_budget ?? 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Business Proponent Dashboard</h1>
        <p className="text-sm text-muted-foreground">Welcome{name ? `, ${name}` : ""}.</p>
      </div>
      {isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Tile icon={FolderKanban} label="Allocated Projects" value={p.length} />
          <Tile icon={FolderKanban} label="Active Projects" value={active} />
          <Tile icon={Clock} label="Objections Raised" value={pending} tone="warning" />
          <Tile icon={CheckCircle2} label="Completed" value={completed} tone="secondary" />
          <BudgetTile label="Budget Utilised" value={utilized} tone="secondary" />
        </div>
      )}
      <Card className="p-6">
        <h3 className="font-semibold">Recent Projects</h3>
        <div className="mt-4 divide-y">
          {p.slice(0, 5).map((x) => (
            <div key={x.id} className="flex items-center justify-between py-3 text-sm">
              <div>
                <div className="font-medium">{x.title}</div>
                <div className="text-xs text-muted-foreground">
                  {x.project_code} · {x.district} · {x.category}
                </div>
              </div>
              <div className="text-xs text-muted-foreground">{statusLabel(x.project_status)}</div>
            </div>
          ))}
          {p.length === 0 && (
            <div className="py-6 text-center text-sm text-muted-foreground">
              No projects assigned yet.
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

function DeptDashboard() {
  const { departmentName } = useAuth();
  const { data: projects, isLoading } = useQuery({
    queryKey: ["dept-projects"],
    queryFn: async () => {
      const { data } = await supabase
        .from("projects")
        .select("*")
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });
  const { data: updates } = useQuery({
    queryKey: ["dept-updates"],
    queryFn: async () => {
      const { data } = await supabase
        .from("progress_updates")
        .select("id, project_id, verification_status, review_deadline, update_date");
      return data ?? [];
    },
  });

  const p = projects ?? [];
  const u = updates ?? [];
  const now = new Date();
  const pending = u.filter((x) => x.verification_status === "pending");
  const overdue = pending.filter(
    (x) => x.review_deadline && new Date(x.review_deadline) < now,
  ).length;
  const objections = u.filter((x) => x.verification_status === "rejected").length;
  const infoReq = u.filter((x) => x.verification_status === "info_requested").length;
  const active = p.filter((x) => ["assigned", "in_progress"].includes(x.project_status)).length;
  const completed = p.filter((x) => ["completed", "archived"].includes(x.project_status)).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Department Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          {departmentName ?? "Department"} — projects mapped to your department.
        </p>
      </div>

      {isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Tile
              icon={ClipboardCheck}
              label="Pending Reviews"
              value={pending.length}
              tone="warning"
            />
            <Tile icon={AlertTriangle} label="Overdue Reviews" value={overdue} tone="warning" />
            <Tile icon={AlertTriangle} label="Objections Raised" value={objections} />
            <Tile icon={Calendar} label="Info Requested" value={infoReq} />
            <Tile icon={FolderKanban} label="Department Projects" value={p.length} />
            <Tile icon={ShieldCheck} label="Active Projects" value={active} tone="secondary" />
            <Tile icon={CheckCircle2} label="Completed" value={completed} tone="secondary" />
          </div>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Recent Department Projects</h3>
              <Link to="/review-queue" className="text-xs text-primary hover:underline">
                Open review queue →
              </Link>
            </div>
            <div className="mt-4 divide-y">
              {p.slice(0, 6).map((x) => (
                <Link
                  key={x.id}
                  to="/projects/$code"
                  params={{ code: x.project_code }}
                  className="flex items-center justify-between py-3 text-sm hover:bg-muted/40 -mx-2 px-2 rounded"
                >
                  <div>
                    <div className="font-medium">{x.title}</div>
                    <div className="text-xs text-muted-foreground">
                      {x.project_code} · {x.district} · {x.category}
                    </div>
                  </div>
                  <Badge variant="outline">{statusLabel(x.project_status)}</Badge>
                </Link>
              ))}
              {p.length === 0 && (
                <div className="py-6 text-center text-sm text-muted-foreground">
                  No projects mapped to your department yet.
                </div>
              )}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

function Tile({
  icon: Icon,
  label,
  value,
  tone,
  hint,
  to,
  search,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  tone?: "secondary" | "warning";
  hint?: string;
  to?: string;
  search?: Record<string, unknown>;
}) {
  const bg =
    tone === "secondary"
      ? "bg-secondary/10 text-secondary"
      : tone === "warning"
        ? "bg-accent/20 text-accent-foreground"
        : "bg-primary/10 text-primary";

  const card = (
    <Card className={`p-4 ${to ? "transition hover:border-primary hover:shadow-sm" : ""}`}>
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs text-muted-foreground">{label}</div>
          <div className="mt-1 text-2xl font-bold">{value}</div>
        </div>
        <div className={`flex h-9 w-9 items-center justify-center rounded-md ${bg}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
    </Card>
  );

  const clickable = to ? (
    <Link to={to as never} search={search as never} className="block">
      {card}
    </Link>
  ) : (
    card
  );

  if (!hint) return clickable;
  return (
    <TooltipProvider delayDuration={150}>
      <UITooltip>
        <TooltipTrigger asChild>{clickable}</TooltipTrigger>
        <TooltipContent className="max-w-xs">{hint}</TooltipContent>
      </UITooltip>
    </TooltipProvider>
  );
}
function BudgetTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: "secondary" | "accent";
}) {
  const bg =
    tone === "secondary"
      ? "bg-secondary/10 text-secondary"
      : tone === "accent"
        ? "bg-accent/20 text-accent-foreground"
        : "bg-primary/10 text-primary";
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs text-muted-foreground">{label}</div>
          <div className="mt-1 text-2xl font-bold">{formatINR(value)}</div>
        </div>
        <div className={`flex h-9 w-9 items-center justify-center rounded-md ${bg}`}>
          <IndianRupee className="h-4 w-4" />
        </div>
      </div>
    </Card>
  );
}
