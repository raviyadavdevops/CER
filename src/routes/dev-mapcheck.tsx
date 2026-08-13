// TEMPORARY verification harness — mirrors the SEAC dashboard layout with
// sample data so the design can be checked without signing in. Delete once the
// visual check is done.
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  Activity,
  History,
  IndianRupee,
  Layers,
  ListOrdered,
  Map as MapIcon,
  PieChart as PieIcon,
  Wallet,
} from "lucide-react";
import { ChartCard } from "@/components/dashboard/chart-card";
import { Donut, type DonutSlice } from "@/components/dashboard/donut-card";
import { BudgetOverview } from "@/components/dashboard/budget-overview";
import { RecentActivity } from "@/components/dashboard/recent-activity";
import { TopCategories } from "@/components/dashboard/top-categories";
import { HeroBanner } from "@/components/dashboard/hero-banner";
import { HaryanaMap, MapLegend, type DistrictDatum } from "@/components/dashboard/haryana-map";
import { DistrictRanking } from "@/components/dashboard/district-ranking";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { SegmentedTabs } from "@/components/dashboard/segmented-tabs";
import { ALIASED_DISTRICTS, collapseTail, TOTAL_DISTRICT_COUNT } from "@/lib/dashboard-metrics";
import { CATEGORICAL, LIFECYCLE_COLOR, OTHER_GRAY } from "@/lib/chart-palette";
import { LIFECYCLE_LABEL, LIFECYCLE_STAGES, type LifecycleStage } from "@/lib/project-status";

export const Route = createFileRoute("/dev-mapcheck")({ component: Check });

const RAW: Record<string, Partial<Record<LifecycleStage, number>>> = {
  Gurugram: { active: 1, allocated: 1, unallocated: 1 },
  Faridabad: { under_approval: 2, completed: 2 },
  Hisar: { unallocated: 3 },
  Karnal: { allocated: 2 },
  Ambala: { active: 1 },
  Rohtak: { under_approval: 3 },
  Panipat: { completed: 2 },
  Sirsa: { rejected_revision: 1 },
};

const MAP_FILTERS: { value: LifecycleStage | "all"; label: string }[] = [
  { value: "all", label: "All projects" },
  ...LIFECYCLE_STAGES.map((s) => ({ value: s, label: LIFECYCLE_LABEL[s] })),
];

const categoryCounts = [
  { name: "Drinking Water", value: 8 },
  { name: "Renewable Energy", value: 7 },
  { name: "Skill Development", value: 6 },
  { name: "Rural Infrastructure", value: 5 },
  { name: "Healthcare", value: 4 },
  { name: "Environment & Plantation", value: 3 },
  { name: "Community Buildings", value: 3 },
  { name: "Women Empowerment", value: 2 },
  { name: "Waste Management", value: 2 },
  { name: "Sports Infrastructure", value: 1 },
  { name: "Digital Infrastructure", value: 1 },
];
const catTotal = categoryCounts.reduce((s, d) => s + d.value, 0);
const categoryColored = categoryCounts.map((c, i) => ({
  ...c,
  color: CATEGORICAL[i] ?? OTHER_GRAY,
}));
const categorySlices: DonutSlice[] = collapseTail(categoryColored, 7);
const categoryLegendFull: DonutSlice[] = categoryColored;

const slices: DonutSlice[] = LIFECYCLE_STAGES.map((s, i) => ({
  name: LIFECYCLE_LABEL[s],
  value: [12, 3, 11, 2, 1, 5][i],
  color: LIFECYCLE_COLOR[s],
}));
const total = slices.reduce((s, d) => s + d.value, 0);

const ACTIVITY = [
  ["approve", "Primary Health Sub-Centre Modernisation", 2],
  ["assign", "Community Toilet Complex and Drainage Upgrade", 5],
  ["reject", "Piped Drinking Water Supply Extension", 26],
  ["approve", "Solar Rooftop Installation — District Offices", 50],
  ["assign", "Rural Link Road Resurfacing Phase II", 74],
  ["approve", "Anganwadi Centre Nutrition Kitchen", 98],
  ["assign", "Watershed Development Project", 122],
  ["approve", "Skill Training Centre for Youth", 146],
  ["reject", "Solid Waste Management Facility", 170],
  ["approve", "Digital Literacy Programme Rollout", 194],
].map(([action, title, hrs], i) => ({
  id: String(i),
  action: action as string,
  created_at: new Date(Date.now() - (hrs as number) * 3600000).toISOString(),
  officer_name: "SEAC Master",
  projectCode: null,
  projectTitle: title as string,
}));

function Check() {
  const [mapFilter, setMapFilter] = useState<LifecycleStage | "all">("all");
  const [expandedCard, setExpandedCard] = useState<string | null>(null);
  const toggle = (id: string) => setExpandedCard((cur) => (cur === id ? null : id));
  const isExp = (id: string) => expandedCard === id;
  const mapRowHeight = "lg:h-[58vh] lg:min-h-[420px] lg:max-h-[640px]";

  const districtData: Record<string, DistrictDatum> = {};
  const rawCounts: Record<string, number> = {};
  for (const [name, stages] of Object.entries(RAW)) {
    const tot = LIFECYCLE_STAGES.reduce((s, k) => s + (stages[k] ?? 0), 0);
    districtData[name] = {
      count: mapFilter === "all" ? tot : (stages[mapFilter] ?? 0),
      total: tot,
      breakdown: LIFECYCLE_STAGES.filter((k) => (stages[k] ?? 0) > 0).map((k) => ({
        label: LIFECYCLE_LABEL[k],
        value: stages[k] ?? 0,
        color: LIFECYCLE_COLOR[k],
      })),
    };
    rawCounts[name] = districtData[name].count;
  }

  return (
    <div className="space-y-6 bg-background p-6">
      <HeroBanner
        icon={Activity}
        title="SEAC Dashboard"
        subtitle="Real-time overview of State-wide CER project activities"
        userName="SEAC Master"
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 2xl:grid-cols-8">
        {[
          ["Under Approval", 12],
          ["Approved Projects", 13],
          ["Allocated to Proponent", 2],
          ["Unallocated Projects", 11],
          ["Active Projects", 1],
          ["Objections Raised", 2],
          ["Completed Projects", 1],
          ["Requests for Reassignment", 0],
        ].map(([label, value]) => (
          <KpiTile
            key={label as string}
            icon={Layers}
            label={label as string}
            value={value as number}
          />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <ChartCard
          title="Budget Overview"
          icon={IndianRupee}
          description="How much has reached a proponent."
          className="lg:col-span-12"
        >
          <BudgetOverview total={142000000} allocated={8500000} unallocated={133500000} />
        </ChartCard>

        <ChartCard
          title="Projects by Status"
          icon={PieIcon}
          description="Click a status to view its projects."
          className="lg:col-span-4 lg:h-[580px]"
        >
          <Donut data={slices} total={total} />
        </ChartCard>

        <ChartCard
          title="Recent Activity"
          icon={History}
          description="Latest changes across all projects."
          className="lg:col-span-8 lg:h-[580px]"
        >
          <RecentActivity items={ACTIVITY} scrollable />
        </ChartCard>

        <ChartCard
          title="Projects by District"
          icon={MapIcon}
          description="Click a district to view its projects · ranked alongside."
          className="lg:col-span-12"
        >
          <div className="space-y-4">
            <SegmentedTabs options={MAP_FILTERS} value={mapFilter} onChange={setMapFilter} />

            <div className={`flex flex-col gap-6 lg:flex-row ${mapRowHeight}`}>
              <div className="flex flex-col items-center gap-3 lg:h-full lg:w-2/3 lg:shrink-0">
                <HaryanaMap
                  values={districtData}
                  metricLabel={mapFilter === "all" ? undefined : LIFECYCLE_LABEL[mapFilter]}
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
                  <DistrictRanking values={rawCounts} />
                </div>
              </div>
            </div>
          </div>
        </ChartCard>

        <ChartCard
          title="Projects by Category"
          icon={Layers}
          description="Click a category to view its projects."
          className={isExp("category") ? "lg:col-span-12" : "lg:col-span-7"}
          expanded={isExp("category")}
          onToggleExpand={() => toggle("category")}
        >
          <Donut
            data={categorySlices}
            legend={isExp("category") ? categoryLegendFull : undefined}
            total={catTotal}
            size={isExp("category") ? "large" : "default"}
          />
        </ChartCard>

        <ChartCard
          title="Top Categories by Budget"
          icon={Wallet}
          description="Where the allocated money is going."
          className={isExp("topcat") ? "lg:col-span-12" : "lg:col-span-5"}
          expanded={isExp("topcat")}
          onToggleExpand={() => toggle("topcat")}
        >
          <TopCategories
            columns={isExp("topcat")}
            items={[
              { name: "Rural Infrastructure", amount: 2300000 },
              { name: "Skill Development", amount: 1700000 },
              { name: "Renewable Energy", amount: 1700000 },
              { name: "Healthcare", amount: 1100000 },
              { name: "Drinking Water", amount: 1030000 },
            ]}
            total={14200000}
          />
        </ChartCard>
      </div>
    </div>
  );
}
