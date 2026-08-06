import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { HARYANA_DISTRICTS } from "@/lib/haryana";
import { toast } from "sonner";
import { Loader2, RefreshCw, Pencil, Trash2, Users } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/users")({
  component: UserManagement,
});

type AppRole = "government" | "business" | "department" | "admin";
type Status = "pending" | "approved" | "rejected";

interface UserRow {
  id: string;
  email: string | null;
  full_name: string | null;
  org_name: string | null;
  phone: string | null;
  district: string | null;
  department_id: string | null;
  status: Status;
  created_at: string;
  roles: AppRole[];
}

interface Dept {
  id: string;
  name: string;
}

interface EditForm {
  full_name: string;
  org_name: string;
  phone: string;
  district: string;
  department_id: string;
  status: Status;
  role: "none" | "government" | "business" | "department";
  is_admin: boolean;
}

const STATUS_STYLES: Record<Status, string> = {
  pending: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  approved: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  rejected: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
};

const DISTRICT_NONE = "__none__";

function UserManagement() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [depts, setDepts] = useState<Dept[]>([]);
  const [loading, setLoading] = useState(true);
  const [myId, setMyId] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const [editing, setEditing] = useState<UserRow | null>(null);
  const [form, setForm] = useState<EditForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<UserRow | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data: sess } = await supabase.auth.getSession();
    setMyId(sess.session?.user.id ?? null);
    const [{ data: profiles, error }, { data: roleRows }, { data: deptRows }] = await Promise.all([
      supabase
        .from("profiles")
        .select(
          "id, email, full_name, org_name, phone, district, department_id, status, created_at",
        )
        .order("created_at", { ascending: false }),
      supabase.from("user_roles").select("user_id, role"),
      supabase.from("departments").select("id, name").order("name"),
    ]);
    if (error) toast.error(error.message);
    const rolesByUser = new Map<string, AppRole[]>();
    for (const r of roleRows ?? []) {
      const arr = rolesByUser.get(r.user_id) ?? [];
      arr.push(r.role as AppRole);
      rolesByUser.set(r.user_id, arr);
    }
    setUsers(
      (profiles ?? []).map((p) => ({
        ...(p as Omit<UserRow, "roles">),
        roles: rolesByUser.get(p.id) ?? [],
      })),
    );
    setDepts((deptRows ?? []) as Dept[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const c = {
      total: users.length,
      pending: 0,
      approved: 0,
      rejected: 0,
      admin: 0,
      government: 0,
      business: 0,
      department: 0,
    };
    for (const u of users) {
      c[u.status]++;
      for (const r of u.roles) c[r]++;
    }
    return c;
  }, [users]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      [u.full_name, u.email, u.org_name].some((f) => f?.toLowerCase().includes(q)),
    );
  }, [users, query]);

  const openEdit = (u: UserRow) => {
    setEditing(u);
    setForm({
      full_name: u.full_name ?? "",
      org_name: u.org_name ?? "",
      phone: u.phone ?? "",
      district: u.district ?? "",
      department_id: u.department_id ?? "",
      status: u.status,
      role: (u.roles.find((r) => r !== "admin") as EditForm["role"]) ?? "none",
      is_admin: u.roles.includes("admin"),
    });
  };

  const save = async () => {
    if (!editing || !form) return;
    setSaving(true);
    const { error } = await supabase.rpc("admin_update_user", {
      _target: editing.id,
      _full_name: form.full_name,
      _org_name: form.org_name,
      _phone: form.phone,
      // District + department only apply to department (officer) accounts.
      _district: form.role === "department" ? form.district : "",
      _department_id: form.role === "department" ? form.department_id : "",
      _status: form.status,
      _role: form.role === "none" ? "" : form.role,
      _is_admin: form.is_admin,
    });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("User updated");
    setEditing(null);
    setForm(null);
    load();
  };

  const doDelete = async () => {
    if (!deleting) return;
    setDeletingBusy(true);
    const { error } = await supabase.rpc("admin_delete_user", { _target: deleting.id });
    setDeletingBusy(false);
    if (error) return toast.error(error.message);
    toast.success("User deleted");
    setDeleting(null);
    load();
  };

  // The "organisation" field means different things per role.
  const orgLabel =
    form?.role === "government"
      ? "Department / Authority"
      : form?.role === "department"
        ? "Officer designation"
        : form?.role === "business"
          ? "Company / Organisation"
          : "Organisation";

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Users className="h-6 w-6 text-primary" /> User management
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every account on the portal. Edit profile, role and status, or remove a user.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading} className="gap-2">
          <RefreshCw className="h-4 w-4" /> Refresh
        </Button>
      </div>

      {/* Counts */}
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Total users" value={counts.total} />
        <Stat label="Pending" value={counts.pending} />
        <Stat label="Approved" value={counts.approved} />
        <Stat label="Rejected" value={counts.rejected} />
      </div>
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Admins" value={counts.admin} />
        <Stat label="Government" value={counts.government} />
        <Stat label="Business" value={counts.business} />
        <Stat label="Department" value={counts.department} />
      </div>

      <Input
        placeholder="Search by name, email or organisation…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="mb-4 max-w-sm"
      />

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" /> Loading users…
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Roles</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                    No users found.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((u) => {
                  const isSelf = u.id === myId;
                  return (
                    <TableRow key={u.id}>
                      <TableCell className="font-medium">
                        {u.full_name || "—"}
                        {isSelf && (
                          <span className="ml-2 text-xs text-muted-foreground">(you)</span>
                        )}
                        {u.org_name && (
                          <div className="text-xs text-muted-foreground">{u.org_name}</div>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{u.email}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {u.roles.length === 0 ? (
                            <span className="text-xs text-muted-foreground">—</span>
                          ) : (
                            u.roles.map((r) => (
                              <Badge key={r} variant={r === "admin" ? "default" : "secondary"}>
                                {r}
                              </Badge>
                            ))
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[u.status]}`}
                        >
                          {u.status}
                        </span>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(u.created_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="gap-1"
                            disabled={isSelf}
                            onClick={() => openEdit(u)}
                          >
                            <Pencil className="h-4 w-4" /> Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="gap-1 text-destructive hover:text-destructive"
                            disabled={isSelf}
                            onClick={() => setDeleting(u)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Edit dialog */}
      <Dialog
        open={!!editing}
        onOpenChange={(o) => {
          if (!o) {
            setEditing(null);
            setForm(null);
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit user</DialogTitle>
            <DialogDescription>{editing?.email}</DialogDescription>
          </DialogHeader>

          {form && (
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label>Full name</Label>
                <Input
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label>{orgLabel}</Label>
                <Input
                  value={form.org_name}
                  onChange={(e) => setForm({ ...form, org_name: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label>Phone</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label>Status</Label>
                  <Select
                    value={form.status}
                    onValueChange={(v) => setForm({ ...form, status: v as Status })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="approved">Approved</SelectItem>
                      <SelectItem value="rejected">Rejected</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label>Portal role</Label>
                  <Select
                    value={form.role}
                    onValueChange={(v) => setForm({ ...form, role: v as EditForm["role"] })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      <SelectItem value="government">Government Authority</SelectItem>
                      <SelectItem value="business">Business Proponent</SelectItem>
                      <SelectItem value="department">Department</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Department + district apply only to department (officer) accounts. */}
              {form.role === "department" && (
                <div className="grid grid-cols-2 items-start gap-4">
                  <div className="grid gap-2">
                    <Label>Department</Label>
                    <Select
                      value={form.department_id || DISTRICT_NONE}
                      onValueChange={(v) =>
                        setForm({ ...form, department_id: v === DISTRICT_NONE ? "" : v })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="—" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={DISTRICT_NONE}>—</SelectItem>
                        {depts.map((d) => (
                          <SelectItem key={d.id} value={d.id}>
                            {d.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label>District</Label>
                    <Select
                      value={form.district || DISTRICT_NONE}
                      onValueChange={(v) =>
                        setForm({ ...form, district: v === DISTRICT_NONE ? "" : v })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="All districts" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={DISTRICT_NONE}>All districts</SelectItem>
                        {HARYANA_DISTRICTS.map((d) => (
                          <SelectItem key={d} value={d}>
                            {d}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      Restricts this officer to projects in the selected district. Leave as “All
                      districts” for no restriction.
                    </p>
                  </div>
                </div>
              )}
              <div className="flex items-center justify-between rounded-md border p-3">
                <div>
                  <Label className="font-medium">Administrator</Label>
                  <p className="text-xs text-muted-foreground">
                    Full access to Administration (approve users, manage accounts).
                  </p>
                </div>
                <Switch
                  checked={form.is_admin}
                  onCheckedChange={(c) => setForm({ ...form, is_admin: c })}
                />
              </div>
              {form.status !== "approved" && (form.role !== "none" || form.is_admin) && (
                <p className="text-xs text-amber-600">
                  Roles only take effect when status is Approved — a non-approved user holds no
                  roles.
                </p>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setEditing(null);
                setForm(null);
              }}
            >
              Cancel
            </Button>
            <Button onClick={save} disabled={saving} className="gap-2">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this user?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes <span className="font-medium">{deleting?.email}</span> and
              all their data (profile, roles, and any business record). This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingBusy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                doDelete();
              }}
              disabled={deletingBusy}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deletingBusy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card className="p-4">
      <div className="text-2xl font-bold text-primary">{value}</div>
      <div className="mt-1 text-xs text-muted-foreground">{label}</div>
    </Card>
  );
}
