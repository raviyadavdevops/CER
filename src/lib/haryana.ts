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

// Progress % is implied by the milestone (no separate manual field).
export const MILESTONE_PERCENT: Record<string, number> = {
  "Project Assigned": 0,
  "Site Handover": 5,
  "Work Started": 10,
  "Procurement Completed": 15,
  "Construction Started": 20,
  "25% Complete": 25,
  "50% Complete": 50,
  "75% Complete": 75,
  "Work Completed": 100,
  "Final Inspection": 100,
  "Project Closed": 100,
};

export function milestonePercent(m: string): number {
  return MILESTONE_PERCENT[m] ?? 0;
}

export const PROPOSAL_SOURCES = ["government", "business", "community"] as const;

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

export function formatINR(n: number | null | undefined): string {
  const v = Number(n ?? 0);
  const sign = v < 0 ? "-" : "";
  const a = Math.abs(v);
  if (a >= 1_00_00_000) return `${sign}₹${(a / 1_00_00_000).toFixed(2)} Cr`;
  if (a >= 1_00_000) return `${sign}₹${(a / 1_00_000).toFixed(2)} L`;
  return `${sign}₹${a.toLocaleString("en-IN")}`;
}

export function statusLabel(s: string) {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Label for a progress update's `verification_status`.
 *
 * These are NOT the same words as a project's approval status. A reviewer who
 * pushes back on an update raises an *objection* — the update is not
 * "Rejected", and calling it that reads as though the work was thrown out.
 * The database value stays `rejected` for compatibility; only the wording the
 * proponent sees changes.
 */
const VERIFICATION_LABEL: Record<string, string> = {
  pending: "Awaiting Review",
  approved: "Verified",
  auto_approved: "Auto-approved",
  rejected: "Objection Raised",
  info_requested: "Information Requested",
};

export function verificationLabel(s: string): string {
  return VERIFICATION_LABEL[s] ?? statusLabel(s);
}
