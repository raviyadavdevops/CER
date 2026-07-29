import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Session } from "@supabase/supabase-js";

export type AppRole = "government" | "business" | "department";

export interface AuthState {
  session: Session | null;
  loading: boolean;
  role: AppRole | null;
  fullName: string | null;
  orgName: string | null;
  departmentId: string | null;
  departmentCode: string | null;
  departmentName: string | null;
}

export function useAuth(): AuthState & { signOut: () => Promise<void> } {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState<AppRole | null>(null);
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
      setRole(null); setFullName(null); setOrgName(null);
      setDepartmentId(null); setDepartmentCode(null); setDeptName(null);
      return;
    }
    const uid = session.user.id;
    (async () => {
      const [{ data: roles }, { data: profile }] = await Promise.all([
        supabase.from("user_roles").select("role").eq("user_id", uid),
        // deliberately narrow selection; department fields fetched below
        supabase.from("profiles").select("full_name, org_name, department_id").eq("id", uid).maybeSingle(),
      ]);
      const r = roles?.[0]?.role as AppRole | undefined;
      setRole(r ?? null);
      setFullName(profile?.full_name ?? null);
      setOrgName(profile?.org_name ?? null);
      const dId = (profile as { department_id?: string | null } | null)?.department_id ?? null;
      setDepartmentId(dId);
      if (dId) {
        const { data: dept } = await supabase.from("departments").select("code, name").eq("id", dId).maybeSingle();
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

  return { session, loading, role, fullName, orgName, departmentId, departmentCode, departmentName: deptName, signOut };
}
