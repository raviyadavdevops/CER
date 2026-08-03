export const HARYANA_DISTRICTS = [
  "Ambala",
  "Bhiwani",
  "Charkhi Dadri",
  "Faridabad",
  "Fatehabad",
  "Gurugram",
  "Hansi",
  "Hisar",
  "Jhajjar",
  "Jind",
  "Kaithal",
  "Karnal",
  "Kurukshetra",
  "Mahendragarh",
  "Nuh",
  "Palwal",
  "Panchkula",
  "Panipat",
  "Rewari",
  "Rohtak",
  "Sirsa",
  "Sonipat",
  "Yamunanagar",
] as const;
export type HaryanaDistrict = (typeof HARYANA_DISTRICTS)[number];

export const CER_CATEGORIES = [
  "Drinking Water",
  "Sanitation",
  "Education",
  "Healthcare",
  "Environment & Plantation",
  "Skill Development",
  "Rural Infrastructure",
  "Renewable Energy",
  "Community Buildings",
  "Women Empowerment",
  "Livelihood Development",
  "Waste Management",
  "Biodiversity Conservation",
  "Sports Infrastructure",
  "Digital Infrastructure",
] as const;
export type CerCategory = (typeof CER_CATEGORIES)[number];

export const MILESTONES = [
  "Project Assigned",
  "Site Handover",
  "Work Started",
  "Procurement Completed",
  "Construction Started",
  "25% Complete",
  "50% Complete",
  "75% Complete",
  "Work Completed",
  "Final Inspection",
  "Project Closed",
] as const;
export type Milestone = (typeof MILESTONES)[number];

export const PROPOSAL_SOURCES = ["government", "business", "community"] as const;
export const APPROVAL_STATUSES = ["under_approval", "approved", "rejected"] as const;
export const PROJECT_STATUSES = [
  "proposed",
  "approved",
  "assigned",
  "in_progress",
  "completed",
  "archived",
] as const;
export const VERIFICATION_STATUSES = ["pending", "approved", "rejected", "info_requested"] as const;

export const GOVT_DEPARTMENTS = [
  "Environment, Forest & Wildlife",
  "Rural Development",
  "Urban Local Bodies",
  "Public Health Engineering",
  "Education",
  "Health & Family Welfare",
  "Renewable Energy",
  "Women & Child Development",
  "Skill Development & Industrial Training",
  "Sports & Youth Affairs",
] as const;

export const CER_DEPARTMENTS: { code: string; name: string }[] = [
  { code: "environment_forest", name: "Environment, Forest & Wildlife" },
  { code: "rural_development", name: "Rural Development" },
  { code: "urban_local_bodies", name: "Urban Local Bodies" },
  { code: "public_health_engineering", name: "Public Health Engineering" },
  { code: "education", name: "Education" },
  { code: "health_family_welfare", name: "Health & Family Welfare" },
  { code: "renewable_energy", name: "Renewable Energy" },
  { code: "women_child_development", name: "Women & Child Development" },
  { code: "skill_development", name: "Skill Development & Industrial Training" },
  { code: "sports_youth_affairs", name: "Sports & Youth Affairs" },
];

export function departmentName(code: string | null | undefined): string {
  if (!code) return "—";
  return CER_DEPARTMENTS.find((d) => d.code === code)?.name ?? code;
}

export function formatINR(n: number | null | undefined): string {
  const v = Number(n ?? 0);
  if (v >= 1_00_00_000) return `₹${(v / 1_00_00_000).toFixed(2)} Cr`;
  if (v >= 1_00_000) return `₹${(v / 1_00_000).toFixed(2)} L`;
  return `₹${v.toLocaleString("en-IN")}`;
}

export function statusLabel(s: string) {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
