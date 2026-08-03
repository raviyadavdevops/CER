import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Session } from "@supabase/supabase-js";

export type AppRole = "government" | "business" | "department" | "admin";
export type AccountStatus = "pending" | "approved" | "rejected";

export interface AuthState {
  session: Session | null;
  loading: boolean;
  roles: AppRole[];
  /** Portal role (government/business/department) used by the app screens. */
  role: Exclude<AppRole, "admin"> | null;
  isAdmin: boolean;
  status: AccountStatus | null;
  fullName: string | null;
  orgName: string | null;
  departmentId: string | null;
  departmentCode: string | null;
  departmentName: string | null;
}

export function useAuth(): AuthState & { signOut: () => Promise<void> } {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [status, setStatus] = useState<AccountStatus | null>(null);
  const [fullName, setFullName] = useState<string | null>(null);
  const [orgName, setOrgName] = useState<string | null>(null);
  const [departmentId, setDepartmentId] = useState<string | null>(null);
  const [departmentCode, setDepartmentCode] = useState<string | null>(null);
  const [deptName, setDeptName] = useState<string | null>(null);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session?.user) {
      setRoles([]);
      setStatus(null);
      setFullName(null);
      setOrgName(null);
      setDepartmentId(null);
      setDepartmentCode(null);
      setDeptName(null);
      return;
    }
    const uid = session.user.id;
    (async () => {
      const [{ data: roleRows }, { data: profile }] = await Promise.all([
        supabase.from("user_roles").select("role").eq("user_id", uid),
        supabase
          .from("profiles")
          .select("full_name, org_name, department_id, status")
          .eq("id", uid)
          .maybeSingle(),
      ]);
      setRoles((roleRows ?? []).map((r) => r.role as AppRole));
      setStatus((profile as { status?: AccountStatus } | null)?.status ?? null);
      setFullName(profile?.full_name ?? null);
      setOrgName(profile?.org_name ?? null);
      const dId = (profile as { department_id?: string | null } | null)?.department_id ?? null;
      setDepartmentId(dId);
      if (dId) {
        const { data: dept } = await supabase
          .from("departments")
          .select("code, name")
          .eq("id", dId)
          .maybeSingle();
        setDepartmentCode(dept?.code ?? null);
        setDeptName(dept?.name ?? null);
      } else {
        setDepartmentCode(null);
        setDeptName(null);
      }
    })();
  }, [session?.user?.id]);

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const portalRole =
    (roles.find((r) => r !== "admin") as Exclude<AppRole, "admin"> | undefined) ?? null;

  return {
    session,
    loading,
    roles,
    role: portalRole,
    isAdmin: roles.includes("admin"),
    status,
    fullName,
    orgName,
    departmentId,
    departmentCode,
    departmentName: deptName,
    signOut,
  };
}
