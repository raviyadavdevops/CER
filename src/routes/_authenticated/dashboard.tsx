import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/use-auth";
import { Badge } from "@/components/ui/badge";
import { statusLabel } from "@/lib/haryana";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CER_CATEGORIES, HARYANA_DISTRICTS } from "@/lib/haryana";
import { ChartCard } from "@/components/dashboard/chart-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { Donut, type DonutSlice } from "@/components/dashboard/donut-card";
import { SegmentedTabs } from "@/components/dashboard/segmented-tabs";
import { BudgetOverview } from "@/components/dashboard/budget-overview";
import { RecentActivity } from "@/components/dashboard/recent-activity";
import { buildActivityFeed, type StatusHistoryRow, type UpdateFeedRow } from "@/lib/activity-feed";
import { TopCategories } from "@/components/dashboard/top-categories";
import { HaryanaMap, MapLegend, type DistrictDatum } from "@/components/dashboard/haryana-map";
import { DistrictRanking } from "@/components/dashboard/district-ranking";
import { HeroBanner } from "@/components/dashboard/hero-banner";
import { CATEGORICAL, LIFECYCLE_COLOR, OTHER_GRAY } from "@/lib/chart-palette";
import {
  ALIASED_DISTRICTS,
  collapseTail,
  resolveDistrict,
  TOTAL_DISTRICT_COUNT,
} from "@/lib/dashboard-metrics";
import {
  LIFECYCLE_LABEL,
  LIFECYCLE_STAGES,
  lifecycleBreakdown,
  lifecycleStage,
  type LifecycleStage,
} from "@/lib/project-status";

/** Options for the map's "colour by" radio group. */
const MAP_FILTERS: { value: LifecycleStage | "all"; label: string }[] = [
  { value: "all", label: "All projects" },
  ...LIFECYCLE_STAGES.map((s) => ({ value: s, label: LIFECYCLE_LABEL[s] })),
];

/** Lifecycle stage colours come from the shared palette — see chart-palette.ts. */
const STAGE_COLOR = LIFECYCLE_COLOR;

/**
 * Which /projects tab shows a given lifecycle stage.
 *
 * The donut partitions projects by lifecycle stage, but /projects only accepts
 * its own `tab` values in `validateSearch` — an unrecognised search key is
 * dropped, so clicking a legend row has to be translated, not passed through.
 */
const STAGE_TAB = {
  under_approval: "under",
  rejected_revision: "needs_revision",
  unallocated: "unallocated",
  allocated: "allocated",
  active: "active",
  completed: "completed",
} as const satisfies Record<LifecycleStage, string>;

/** Legend rows are keyed by their human label, so map back to the stage. */
const STAGE_BY_LABEL = new Map<string, LifecycleStage>(
  LIFECYCLE_STAGES.map((s) => [LIFECYCLE_LABEL[s], s]),
);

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
  Activity,
  Map as MapIcon,
  PieChart as PieIcon,
  Wallet,
  History,
  Layers,
  ListOrdered,
  RefreshCw,
  UserCheck,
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
  const navigate = useNavigate();
  const [mapDistrict, setMapDistrict] = useState<string>("all");
  /** Which lifecycle stage the choropleth colours by; "all" = every project. */
  const [mapFilter, setMapFilter] = useState<LifecycleStage | "all">("all");

  // Only the two category panels expand — they are the ones that truncate
  // what they show (the donut folds its tail, the budget bars stop at five).
  // At most one is open at a time, so the grid keeps a single focal point.
  const [expandedCard, setExpandedCard] = useState<string | null>(null);
  const toggle = (id: string) => setExpandedCard((cur) => (cur === id ? null : id));
  const isExp = (id: string) => expandedCard === id;

  // The map+ranking row's height is a viewport-height clamp rather than a
  // fixed pixel guess — that's what lets the map fill however much vertical
  // room a laptop screen actually has instead of being cut off (too small a
  // fixed height) or dwarfed (too generous one on a large monitor). Both the
  // map (via its own aspect-ratio, lg:flex-1) and the ranking column (via
  // lg:h-full) size against this same row height, so they always match.
  const mapRowHeight = "lg:h-[58vh] lg:min-h-[420px] lg:max-h-[640px]";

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
      const { data, error } = await supabase.from("progress_updates").select("verification_status");
      if (error) throw error;
      return data ?? [];
    },
  });
  const { data: history } = useQuery({
    queryKey: ["status-history", "recent"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("project_status_history")
        .select("id, project_id, action, officer_name, created_at, projects(project_code, title)")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as unknown as StatusHistoryRow[];
    },
  });

  // Progress updates carry the work the portal actually runs on — a proponent
  // filing an update and the review thread that follows. The status-history
  // table records none of it, so the feed reads them separately and merges.
  const { data: updateFeed } = useQuery({
    queryKey: ["updates", "feed"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("progress_updates")
        .select(
          "id, project_id, milestone, description, progress_percent, created_at, business_user_id, business_response, business_responded_at, verification_status, verifier_comment, verified_at, verified_by, auto_approved, review_thread, projects(project_code, title)",
        )
        .order("created_at", { ascending: false })
        .limit(150);
      if (error) throw error;
      return (data ?? []) as unknown as UpdateFeedRow[];
    },
  });

  // Names for the ids on those rows. RLS may hide other users' profiles; the
  // feed renders without a name rather than failing when it does.
  const { data: profileNames } = useQuery({
    queryKey: ["profiles", "names"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("id, full_name");
      const byId = new Map<string, string>();
      for (const r of data ?? []) if (r.full_name) byId.set(r.id, r.full_name);
      return byId;
    },
  });

  const p = projects ?? [];
  const u = updates ?? [];

  const stat = {
    total: p.length,
    under: p.filter((x) => x.approval_status === "under_approval").length,
    // Approved and still live (excludes completed/archived) — matches the
    // Projects "Approved" tab so the tile and the list agree.
    approved: p.filter((x) => x.approval_status === "approved" && x.project_status !== "archived")
      .length,
    // Allocated = a business proponent is assigned and the project isn't yet
    // completed/archived (covers both "assigned" and "in_progress").
    allocated: p.filter((x) => x.assigned_business_id && x.project_status !== "archived").length,
    // Unallocated = approved, no proponent yet, and not completed/archived.
    unallocated: p.filter(
      (x) =>
        x.approval_status === "approved" &&
        !x.assigned_business_id &&
        x.project_status !== "archived",
    ).length,
    active: p.filter((x) => x.project_status === "in_progress").length,
    completed: p.filter((x) => ["completed", "archived"].includes(x.project_status)).length,
    objections: u.filter((x) => x.verification_status === "rejected").length,
    reassignRequests: p.filter((x) => x.reassignment_requested_at).length,
  };

  // -- Budgets -------------------------------------------------------------
  const totalCerBudget = p.reduce((s, x) => s + Number(x.allocated_budget ?? 0), 0);
  const budgetAllocated = p
    .filter((x) => x.assigned_business_id)
    .reduce((s, x) => s + Number(x.allocated_budget ?? 0), 0);
  const budgetUnallocated = totalCerBudget - budgetAllocated;

  // -- Lifecycle donut (mutually exclusive; shares sum to 100%) -------------
  const breakdown = lifecycleBreakdown(p);
  const statusSlices: DonutSlice[] = LIFECYCLE_STAGES.map((s) => ({
    name: LIFECYCLE_LABEL[s],
    value: breakdown[s],
    color: STAGE_COLOR[s],
  }));

  // -- District choropleth --------------------------------------------------
  // Drawing folds aliased districts onto their parent shape (Hansi → Hisar),
  // but coverage counts the raw value so all 23 districts are represented.
  // Per-district stage counts. `drawn` folds aliased districts onto the shape
  // that renders them (Hansi → Hisar); `raw` keeps all 23 distinct so counts
  // and the ranking stay accurate.
  const emptyStages = () =>
    Object.fromEntries(LIFECYCLE_STAGES.map((s) => [s, 0])) as Record<LifecycleStage, number>;
  const drawnStages: Record<string, Record<LifecycleStage, number>> = {};
  const rawStages: Record<string, Record<LifecycleStage, number>> = {};
  for (const x of p) {
    const stage = lifecycleStage(x);
    const drawn = resolveDistrict(x.district);
    (drawnStages[drawn] ??= emptyStages())[stage] += 1;
    (rawStages[x.district] ??= emptyStages())[stage] += 1;
  }

  // The radio filter decides what the choropleth colours by; the tooltip always
  // shows the full split so "3 projects" is never left unexplained.
  const districtData: Record<string, DistrictDatum> = {};
  for (const [name, stages] of Object.entries(drawnStages)) {
    const total = LIFECYCLE_STAGES.reduce((s, k) => s + stages[k], 0);
    districtData[name] = {
      count: mapFilter === "all" ? total : stages[mapFilter],
      total,
      breakdown: LIFECYCLE_STAGES.filter((k) => stages[k] > 0).map((k) => ({
        label: LIFECYCLE_LABEL[k],
        value: stages[k],
        color: STAGE_COLOR[k],
      })),
    };
  }

  // Ranking uses the same filter so the list and the map always agree.
  const districtCountsRaw: Record<string, number> = {};
  for (const [name, stages] of Object.entries(rawStages)) {
    districtCountsRaw[name] =
      mapFilter === "all" ? LIFECYCLE_STAGES.reduce((s, k) => s + stages[k], 0) : stages[mapFilter];
  }

  // -- Projects by category -------------------------------------------------
  // Collapsed: the six leaders as donut slices plus an "Other" fold, because a
  // ring of 15 near-identical slivers reads as noise. Expanded: every category
  // as bars, which stay legible at any count and need no extra hues.
  const categoryCounts = Object.entries(
    p.reduce<Record<string, number>>((acc, x) => {
      acc[x.category] = (acc[x.category] ?? 0) + 1;
      return acc;
    }, {}),
  )
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  // Hues are assigned down the ranked list and the tail folds into a single
  // grey "Other" — the palette is never cycled to cover a longer list.
  const categoryColored = categoryCounts.map((c, i) => ({
    ...c,
    color: CATEGORICAL[i] ?? OTHER_GRAY,
  }));
  const categorySlices: DonutSlice[] = collapseTail(categoryColored, 7);
  // Expanded, the legend enumerates every category while the ring keeps its
  // seven-hue fold: 15 slivers in one ring would need the palette cycled, so
  // two unrelated categories would end up the same colour. The folded ones
  // carry the grey "Other" swatch, so it stays clear which wedge they are in.
  const categoryLegendFull: DonutSlice[] = categoryColored;

  // -- Top categories by allocated budget -----------------------------------
  // Expanding the panel reveals every funded category, not just the top five.
  const topCategoriesFull = Object.entries(
    p.reduce<Record<string, number>>((acc, x) => {
      acc[x.category] = (acc[x.category] ?? 0) + Number(x.allocated_budget ?? 0);
      return acc;
    }, {}),
  )
    .map(([name, amount]) => ({ name, amount }))
    .filter((c) => c.amount > 0)
    .sort((a, b) => b.amount - a.amount);
  const topCategories = topCategoriesFull.slice(0, 5);

  const activityFull = buildActivityFeed({
    history: history ?? [],
    updates: updateFeed ?? [],
    profiles: profileNames,
  });

  return (
    <div className="space-y-6">
      <HeroBanner
        icon={Activity}
        title="SEAC Dashboard"
        subtitle="Real-time overview of State-wide CER project activities"
        userName={name}
      />

      {isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : (
        <>
          {/* KPI row — all eight fit on one line at very wide viewports. */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 2xl:grid-cols-8">
            <KpiTile
              icon={FolderKanban}
              label="Under Approval"
              value={stat.under}
              hint="Projects awaiting SEAC approval."
              to="/projects"
              search={{ tab: "under" }}
            />
            <KpiTile
              icon={Clock}
              label="Approved Projects"
              value={stat.approved}
              tone="default"
              hint="Projects approved by SEAC and still live."
              to="/projects"
              search={{ tab: "approved" }}
            />
            <KpiTile
              icon={UserCheck}
              label="Allocated to Proponent"
              value={stat.allocated}
              tone="secondary"
              hint="Approved projects assigned to a business proponent."
              to="/projects"
              search={{ tab: "allocated" }}
            />
            <KpiTile
              icon={FolderKanban}
              label="Unallocated Projects"
              value={stat.unallocated}
              tone="warning"
              hint="Approved projects not yet assigned to a proponent — the pipeline's stall point."
              to="/projects"
              search={{ tab: "unallocated" }}
            />
            <KpiTile
              icon={ShieldCheck}
              label="Active Projects"
              value={stat.active}
              tone="default"
              hint="Projects with work currently in progress."
              to="/projects"
              search={{ tab: "active" }}
            />
            <KpiTile
              icon={AlertTriangle}
              label="Objections Raised"
              value={stat.objections}
              tone="destructive"
              hint="Progress updates that were objected to."
              to="/notifications"
            />
            <KpiTile
              icon={Archive}
              label="Completed Projects"
              value={stat.completed}
              tone="success"
              hint="Projects that have been completed and archived."
              to="/projects"
              search={{ tab: "completed" }}
            />
            <KpiTile
              icon={RefreshCw}
              label="Requests for Reassignment"
              value={stat.reassignRequests}
              tone="destructive"
              hint="Assigned projects a business has requested to reassign."
              to="/archive"
            />
          </div>

          {/* 12-column bento. Budget Overview is full width, alone, no
              toggle. Status/Activity below it get an explicit height rather
              than relying on grid stretch: a percentage height inside a grid
              row sized "auto" doesn't resolve against the row's final height
              (that's circular) — it falls back to each item's own natural
              content size, which for a scrollable list is its FULL unclipped
              height, silently defeating the scroll. An explicit height is
              unambiguous and makes the two cards match exactly. */}
          <div className="grid gap-4 lg:grid-cols-12">
            {/* Row 1 — no expand toggle: there's nothing an expanded state
                would show that the collapsed one doesn't. */}
            <ChartCard
              title="Budget Overview"
              icon={IndianRupee}
              description="How much has reached a proponent."
              className="lg:col-span-12"
            >
              <BudgetOverview
                total={totalCerBudget}
                allocated={budgetAllocated}
                unallocated={budgetUnallocated}
              />
            </ChartCard>

            {/* Row 2 — Status a third, Activity the rest, matched height. */}
            <ChartCard
              title="Projects by Status"
              icon={PieIcon}
              description="Click a status to view its projects."
              className="lg:col-span-4 lg:h-[580px]"
            >
              <Donut
                data={statusSlices}
                total={stat.total}
                totalLabel="Total"
                onLegendClick={(label) => {
                  const stage = STAGE_BY_LABEL.get(label);
                  if (!stage) return;
                  navigate({ to: "/projects", search: { tab: STAGE_TAB[stage] } });
                }}
              />
            </ChartCard>

            <ChartCard
              title="Recent Activity"
              icon={History}
              description="Latest changes across all projects."
              className="lg:col-span-8 lg:h-[580px]"
            >
              {/* Scrolls inside the fixed-height card, so the full history is
                  reachable without the card growing to fit it. */}
              <RecentActivity items={activityFull} scrollable />
            </ChartCard>

            {/* Row 3 — map and ranking are one card: they share the same
                filter row and colour-by-stage logic, so splitting them into
                separate cards would duplicate that control and make it look
                like two unrelated charts instead of one view of the same
                data. Map takes two-thirds of the width, ranking the rest. */}
            <ChartCard
              title="Projects by District"
              icon={MapIcon}
              description={`Click a district to view its projects · all ${TOTAL_DISTRICT_COUNT} districts ranked alongside — ${
                mapFilter === "all" ? "all projects" : LIFECYCLE_LABEL[mapFilter]
              }`}
              className="lg:col-span-12"
              action={
                <Select
                  value={mapDistrict}
                  onValueChange={(v) => {
                    setMapDistrict(v);
                    if (v !== "all") {
                      navigate({ to: "/projects", search: { tab: "all", district: v } });
                    }
                  }}
                >
                  <SelectTrigger className="h-8 w-[130px] text-xs">
                    <SelectValue placeholder="All Districts" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Districts</SelectItem>
                    {HARYANA_DISTRICTS.map((d) => (
                      <SelectItem key={d} value={d}>
                        {d}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              }
            >
              <div className="space-y-4">
                {/* One filter row, scoping both the map and the ranking below
                    it — they answer the same question two ways, so they share
                    one control rather than each carrying its own. */}
                <SegmentedTabs options={MAP_FILTERS} value={mapFilter} onChange={setMapFilter} />

                {/* Row height is a viewport-relative clamp (see mapRowHeight)
                    so the map fills the available vertical room instead of a
                    fixed pixel guess; both columns stretch to it (the grid
                    default), so map and ranking always match. */}
                <div
                  // No height transition here: animating `height` against a
                  // min/max clamp left the box stuck at the min-height floor
                  // instead of reaching the vh-based target (verified: with
                  // the transition disabled it renders correctly; with it on,
                  // it doesn't reliably settle) — it snaps instantly instead.
                  className={`flex flex-col gap-6 lg:flex-row ${mapRowHeight}`}
                >
                  <div className="flex flex-col items-center gap-3 lg:h-full lg:w-2/3 lg:shrink-0">
                    <HaryanaMap
                      values={districtData}
                      metricLabel={mapFilter === "all" ? undefined : LIFECYCLE_LABEL[mapFilter]}
                      selected={mapDistrict === "all" ? null : resolveDistrict(mapDistrict)}
                      onSelect={(d) =>
                        navigate({ to: "/projects", search: { tab: "all", district: d } })
                      }
                    />

                    <div className="w-full shrink-0 space-y-1 border-t pt-3">
                      <div className="flex justify-center">
                        <MapLegend />
                      </div>
                      {ALIASED_DISTRICTS.map(([from, into]) => (
                        <p key={from} className="text-center text-[10px] text-muted-foreground">
                          {from} is shown within {into} — its projects are counted separately.
                        </p>
                      ))}
                    </div>
                  </div>

                  <div className="flex min-h-0 min-w-0 flex-1 flex-col border-t pt-4 lg:h-full lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                    <h4 className="mb-3 flex shrink-0 items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <ListOrdered className="h-3.5 w-3.5" />
                      District Ranking
                    </h4>
                    <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden pr-1">
                      <DistrictRanking values={districtCountsRaw} />
                    </div>
                  </div>
                </div>
              </div>
            </ChartCard>

            {/* Row 4 — 7/5 rather than 8/4: the budget bars carry a label and
                a rupee amount on one line, so they need more room than the
                donut's legend does. Both cards truncate what they show (the
                donut folds its tail into "Other", the bars stop at five), so
                both link out to the full list. */}
            <ChartCard
              title="Projects by Category"
              icon={Layers}
              description={
                isExp("category")
                  ? "Every category listed. Click one to view its projects."
                  : "Click a category to view its projects."
              }
              className={isExp("category") ? "lg:col-span-12" : "lg:col-span-7"}
              expanded={isExp("category")}
              onToggleExpand={() => toggle("category")}
            >
              <Donut
                data={categorySlices}
                legend={isExp("category") ? categoryLegendFull : undefined}
                total={stat.total}
                totalLabel="Total"
                size={isExp("category") ? "large" : "default"}
                // Collapsed, the tail is one folded "Other (N categories)" row
                // — not a real category, and /projects would drop it and show
                // everything. Only navigate for names it will actually filter on.
                onLegendClick={(c) => {
                  if (!(CER_CATEGORIES as readonly string[]).includes(c)) return;
                  navigate({ to: "/projects", search: { tab: "all", category: c } });
                }}
                isLegendClickable={(c) => (CER_CATEGORIES as readonly string[]).includes(c)}
              />
            </ChartCard>

            <ChartCard
              title="Top Categories by Budget"
              icon={Wallet}
              description={
                isExp("topcat")
                  ? "Every funded category, ranked."
                  : "Where the allocated money is going."
              }
              className={isExp("topcat") ? "lg:col-span-12" : "lg:col-span-5"}
              expanded={isExp("topcat")}
              onToggleExpand={() => toggle("topcat")}
            >
              <TopCategories
                items={isExp("topcat") ? topCategoriesFull : topCategories}
                columns={isExp("topcat")}
                total={totalCerBudget}
              />
            </ChartCard>
          </div>
        </>
      )}
    </div>
  );
}

function BizDashboard({ name }: { name: string }) {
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
      <HeroBanner
        icon={FolderKanban}
        title="Business Proponent Dashboard"
        subtitle={`Welcome${name ? `, ${name}` : ""}.`}
      />

      {isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <KpiTile icon={FolderKanban} label="Allocated Projects" value={p.length} />
          <KpiTile icon={ShieldCheck} label="Active Projects" value={active} />
          <KpiTile
            icon={AlertTriangle}
            label="Objections Raised"
            value={pending}
            tone="destructive"
          />
          <KpiTile icon={CheckCircle2} label="Completed" value={completed} tone="success" />
          <KpiTile
            icon={IndianRupee}
            label="Budget Utilised"
            value={utilized}
            format="currency"
            tone="secondary"
          />
        </div>
      )}

      <ChartCard
        title="Recent Projects"
        icon={History}
        description="Your most recently updated projects."
        actionTo="/projects"
        actionLabel="View all"
      >
        <div className="divide-y">
          {p.slice(0, 5).map((x) => (
            <Link
              key={x.id}
              to="/projects/$code"
              params={{ code: x.project_code }}
              className="-mx-2 flex items-center justify-between gap-3 rounded px-2 py-3 text-sm hover:bg-muted/40"
            >
              <div className="min-w-0">
                <div className="truncate font-medium">{x.title}</div>
                <div className="text-xs text-muted-foreground">
                  {x.project_code} · {x.district} · {x.category}
                </div>
              </div>
              <Badge variant="outline" className="shrink-0">
                {statusLabel(x.project_status)}
              </Badge>
            </Link>
          ))}
          {p.length === 0 && (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No projects assigned yet.
            </div>
          )}
        </div>
      </ChartCard>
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
      <HeroBanner
        icon={ClipboardCheck}
        title="Department Dashboard"
        subtitle={`${departmentName ?? "Department"} — projects mapped to your department.`}
      />

      {isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 2xl:grid-cols-7">
            <KpiTile
              icon={ClipboardCheck}
              label="Pending Reviews"
              value={pending.length}
              tone="warning"
            />
            <KpiTile icon={AlertTriangle} label="Overdue Reviews" value={overdue} tone="warning" />
            <KpiTile
              icon={AlertTriangle}
              label="Objections Raised"
              value={objections}
              tone="destructive"
            />
            <KpiTile icon={Calendar} label="Info Requested" value={infoReq} tone="accent" />
            <KpiTile icon={FolderKanban} label="Department Projects" value={p.length} />
            <KpiTile icon={ShieldCheck} label="Active Projects" value={active} tone="secondary" />
            <KpiTile icon={CheckCircle2} label="Completed" value={completed} tone="success" />
          </div>

          <ChartCard
            title="Recent Department Projects"
            icon={History}
            description="Latest updates across mapped projects."
            actionTo="/review-queue"
            actionLabel="Open review queue"
          >
            <div className="divide-y">
              {p.slice(0, 6).map((x) => (
                <Link
                  key={x.id}
                  to="/projects/$code"
                  params={{ code: x.project_code }}
                  className="-mx-2 flex items-center justify-between gap-3 rounded px-2 py-3 text-sm hover:bg-muted/40"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium">{x.title}</div>
                    <div className="text-xs text-muted-foreground">
                      {x.project_code} · {x.district} · {x.category}
                    </div>
                  </div>
                  <Badge variant="outline" className="shrink-0">
                    {statusLabel(x.project_status)}
                  </Badge>
                </Link>
              ))}
              {p.length === 0 && (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  No projects mapped to your department yet.
                </div>
              )}
            </div>
          </ChartCard>
        </>
      )}
    </div>
  );
}
