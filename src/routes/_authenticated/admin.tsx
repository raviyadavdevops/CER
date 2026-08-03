import { createFileRoute, redirect } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Loader2, ShieldCheck, RefreshCw, Check, X } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async () => {
    const { data: s } = await supabase.auth.getSession();
    if (!s.session) throw redirect({ to: "/auth" });
    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", s.session.user.id);
    if (!roles?.some((r) => r.role === "admin")) throw redirect({ to: "/dashboard" });
  },
  component: AdminConsole,
});

type GrantableRole = "government" | "business" | "department";

interface PendingProfile {
  id: string;
  email: string | null;
  full_name: string | null;
  org_name: string | null;
  requested_role: GrantableRole | "admin" | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
}

const ROLE_LABELS: Record<GrantableRole, string> = {
  government: "Government Authority",
  business: "Business Proponent",
  department: "Department",
};

function AdminConsole() {
  const [rows, setRows] = useState<PendingProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [roleById, setRoleById] = useState<Record<string, GrantableRole>>({});
  const [noteById, setNoteById] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("profiles")
      .select("id, email, full_name, org_name, requested_role, status, created_at")
      .eq("status", "pending")
      .order("created_at", { ascending: true });
    if (error) toast.error(error.message);
    const list = (data ?? []) as PendingProfile[];
    setRows(list);
    setRoleById((prev) => {
      const next = { ...prev };
      for (const p of list) {
        if (!next[p.id]) {
          const req = p.requested_role;
          next[p.id] = req && req !== "admin" ? req : "business";
        }
      }
      return next;
    });
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const approve = async (id: string) => {
    setBusyId(id);
    const { error } = await supabase.rpc("approve_account", {
      _target: id,
      _role: roleById[id] ?? "business",
      _note: noteById[id]?.trim() || undefined,
    });
    setBusyId(null);
    if (error) return toast.error(error.message);
    toast.success("Account approved");
    setRows((r) => r.filter((x) => x.id !== id));
  };

  const reject = async (id: string) => {
    setBusyId(id);
    const { error } = await supabase.rpc("reject_account", {
      _target: id,
      _note: noteById[id]?.trim() || undefined,
    });
    setBusyId(null);
    if (error) return toast.error(error.message);
    toast.success("Account rejected");
    setRows((r) => r.filter((x) => x.id !== id));
  };

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <ShieldCheck className="h-6 w-6 text-primary" /> Access requests
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Approve or decline accounts awaiting access. Approving assigns the selected role.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading} className="gap-2">
          <RefreshCw className="h-4 w-4" /> Refresh
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" /> Loading requests…
        </div>
      ) : rows.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">
          No pending access requests.
        </Card>
      ) : (
        <div className="space-y-4">
          {rows.map((p) => (
            <Card key={p.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{p.full_name || "(no name)"}</span>
                    {p.requested_role && (
                      <Badge variant="secondary">
                        requested: {ROLE_LABELS[p.requested_role as GrantableRole] ?? p.requested_role}
                      </Badge>
                    )}
                  </div>
                  <div className="mt-1 text-sm text-muted-foreground">{p.email}</div>
                  {p.org_name && (
                    <div className="text-sm text-muted-foreground">{p.org_name}</div>
                  )}
                  <div className="mt-1 text-xs text-muted-foreground">
                    Requested {new Date(p.created_at).toLocaleString()}
                  </div>
                </div>

                <div className="flex flex-col items-stretch gap-2 sm:w-64">
                  <label className="text-xs font-medium text-muted-foreground">Grant role</label>
                  <Select
                    value={roleById[p.id] ?? "business"}
                    onValueChange={(v) =>
                      setRoleById((m) => ({ ...m, [p.id]: v as GrantableRole }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="government">Government Authority</SelectItem>
                      <SelectItem value="business">Business Proponent</SelectItem>
                      <SelectItem value="department">Department</SelectItem>
                    </SelectContent>
                  </Select>
                  <Textarea
                    placeholder="Note (optional, shown to the user if rejected)"
                    rows={2}
                    value={noteById[p.id] ?? ""}
                    onChange={(e) => setNoteById((m) => ({ ...m, [p.id]: e.target.value }))}
                  />
                  <div className="flex gap-2">
                    <Button
                      className="flex-1 gap-1"
                      disabled={busyId === p.id}
                      onClick={() => approve(p.id)}
                    >
                      {busyId === p.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Check className="h-4 w-4" />
                      )}
                      Approve
                    </Button>
                    <Button
                      variant="outline"
                      className="flex-1 gap-1"
                      disabled={busyId === p.id}
                      onClick={() => reject(p.id)}
                    >
                      <X className="h-4 w-4" /> Reject
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
